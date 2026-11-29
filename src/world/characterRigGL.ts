import { smoothstep } from "../art/rand";
import type { CharacterRig } from "./characterPoses";
import { createProgram } from "./globeGL";

const GRID = 24;

// Each joint bends an area of the image mesh. Adjacent triangles share their
// positions so the original alpha edge stays continuous when a joint moves.
const VERT = `#version 300 es
uniform vec2 u_canvasSize;
uniform vec4 u_box;
uniform vec4 u_joints[3];
uniform vec2 u_radii[3];
uniform vec3 u_angles;
uniform vec4 u_pose;
uniform vec4 u_protected;
out vec2 v_uv;

const int GRID = ${GRID};
const vec2 CORNERS[6] = vec2[6](vec2(0, 0), vec2(1, 0), vec2(0, 1), vec2(0, 1), vec2(1, 0), vec2(1, 1));

vec2 turn(vec2 p, float angle) {
  float s = sin(angle), c = cos(angle);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

void main() {
  int cell = gl_VertexID / 6;
  vec2 uv = (vec2(cell % GRID, cell / GRID) + CORNERS[gl_VertexID % 6]) / float(GRID);
  vec2 size = u_box.zw;
  vec2 outside = max(max(u_protected.xy - uv, uv - u_protected.zw), vec2(0));
  float bend = u_protected.z > u_protected.x ? smoothstep(0.0, 0.065, length(outside)) : 1.0;
  vec2 offset = vec2(0);
  for (int i = 0; i < 3; i++) {
    vec2 arm = (uv - u_joints[i].xy) * size;
    float distance = length((uv - u_joints[i].zw) / u_radii[i]);
    float weight = 1.0 - smoothstep(0.56, 1.0, distance);
    offset += weight * bend * (turn(arm, u_angles[i]) - arm);
  }
  bool airborne = u_pose.w > 0.5;
  vec2 root = vec2(0.5, airborne ? 0.52 : 1.0) * size;
  vec2 p = uv * size + offset - root;
  float squash = airborne ? 0.0 : u_pose.z;
  p *= vec2(1.0 + squash * 0.5, 1.0 - squash);
  p = turn(p, airborne ? u_pose.z : 0.0);
  p += root + u_box.xy + u_pose.xy * size;
  v_uv = uv;
  gl_Position = vec4((p / u_canvasSize) * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision mediump float;
in vec2 v_uv;
uniform sampler2D u_sprite;
out vec4 color;
void main() {
  vec4 sprite = texture(u_sprite, v_uv);
  // Warm light from the top left and a little blue reflected back from the world.
  float key = 1.0 - smoothstep(0.18, 0.84, dot(v_uv, vec2(0.57, 0.43)));
  vec3 light = mix(vec3(0.92, 1.02, 1.13), vec3(1.17, 1.12, 1.055), key);
  color = vec4(min(sprite.rgb * light + sprite.a * (0.014 + 0.019 * key), vec3(sprite.a)), sprite.a);
}`;

type Sprite = {
  image: HTMLImageElement;
  rig: CharacterRig;
  texture: WebGLTexture;
  joints: Float32Array;
  radii: Float32Array;
  box: [number, number, number, number];
  travel: [number, number];
};

export class CharacterRigGL {
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private sprites: Sprite[] = [];
  private canvasSize: [number, number] = [1, 1];
  private u: Record<string, WebGLUniformLocation | null> = {};

  constructor(private gl: WebGL2RenderingContext, sprites: { image: HTMLImageElement; rig: CharacterRig }[]) {
    this.program = createProgram(gl, VERT, FRAG);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.useProgram(this.program);
    for (const name of ["u_canvasSize", "u_box", "u_joints", "u_radii", "u_angles", "u_pose", "u_protected", "u_sprite"]) {
      const uniform = name === "u_joints" || name === "u_radii" ? `${name}[0]` : name;
      this.u[name] = gl.getUniformLocation(this.program, uniform);
    }
    gl.uniform1i(this.u.u_sprite, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.clearColor(0, 0, 0, 0);

    try {
      for (const { image, rig } of sprites) {
        const texture = gl.createTexture();
        if (!texture) throw new Error("Character texture unavailable");
        const sprite: Sprite = {
          image, rig, texture, joints: new Float32Array(12), radii: new Float32Array(6).fill(1), box: [0, 0, 0, 0], travel: [0, 0],
        };
        this.sprites.push(sprite);
        rig.joints.forEach(([px, py, cx, cy, rx, ry], i) => {
          sprite.joints.set([px, py, cx, cy], i * 4);
          sprite.radii.set([rx, ry], i * 2);
        });
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  /** Keep the drawing buffer around the sprites instead of clearing a full-screen canvas. */
  resize(canvas: HTMLCanvasElement, host: HTMLElement) {
    const origin = host.getBoundingClientRect();
    const flightRange = Math.min(origin.width * 0.32, origin.height * 0.33);
    const frames = this.sprites.map((sprite) => {
      const rect = sprite.image.getBoundingClientRect();
      const airborne = !!sprite.rig.pose(0).flight;
      const x = rect.left - origin.left, y = rect.top - origin.top;
      const pad = Math.max(rect.width, rect.height) * 0.23;
      if (airborne) {
        const clearance = rect.width * 0.15;
        const range = (room: number) => Math.max(0, Math.min(room - clearance, flightRange)) / Math.max(1, rect.width);
        sprite.travel = [range(x), range(origin.width - x - rect.width)];
      }
      return {
        x, y, width: rect.width, height: rect.height,
        left: x - pad - sprite.travel[0] * rect.width,
        right: x + pad + (1 + sprite.travel[1]) * rect.width,
        top: y - pad - (airborne ? rect.height * 0.84 : 0),
        bottom: y + rect.height + pad,
      };
    });
    const left = Math.max(0, Math.floor(Math.min(...frames.map((r) => r.left))));
    const top = Math.max(0, Math.floor(Math.min(...frames.map((r) => r.top))));
    const right = Math.min(origin.width, Math.ceil(Math.max(...frames.map((r) => r.right))));
    const bottom = Math.min(origin.height, Math.ceil(Math.max(...frames.map((r) => r.bottom))));
    const width = Math.max(1, right - left), height = Math.max(1, bottom - top);
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    this.gl.viewport(0, 0, canvas.width, canvas.height);
    this.canvasSize = [width, height];
    this.sprites.forEach((sprite, i) => {
      const { x, y, width, height } = frames[i];
      sprite.box = [x - left, y - top, width, height];
    });
  }

  draw(seconds: number, swoopShadow: HTMLDivElement | null) {
    const gl = this.gl;
    const strength = smoothstep(0, 0.32, seconds);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(this.u.u_canvasSize, ...this.canvasSize);
    for (const { box, joints, radii, rig, texture, travel } of this.sprites) {
      const { angles, squash = 0, flight } = rig.pose(seconds);
      const center = (travel[1] - travel[0]) / 2;
      const radius = (travel[0] + travel[1]) / 2;
      const x = flight ? (center + flight.x * radius) * strength : 0;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform4f(this.u.u_box, ...box);
      gl.uniform4fv(this.u.u_joints, joints);
      gl.uniform2fv(this.u.u_radii, radii);
      gl.uniform3f(this.u.u_angles, angles[0] * strength, angles[1] * strength, angles[2] * strength);
      gl.uniform4f(this.u.u_protected, ...(rig.protectedArea ?? [0, 0, 0, 0] as const));
      gl.uniform4f(this.u.u_pose, x, (flight?.y ?? 0) * strength, (flight?.tilt ?? squash) * strength, Number(!!flight));
      gl.drawArrays(gl.TRIANGLES, 0, GRID * GRID * 6);

      if (flight && swoopShadow) {
        const rise = flight.rise * strength;
        const shift = (x + 0.12 * rise) * box[2];
        swoopShadow.style.transform = `translate(${shift}px, ${box[2] * rise * 0.047}px) scale(${1 - rise * 0.22})`;
        swoopShadow.style.opacity = `${1 - rise * 0.34}`;
      }
    }
  }

  dispose() {
    for (const { texture } of this.sprites) this.gl.deleteTexture(texture);
    this.gl.deleteVertexArray(this.vao);
    this.gl.deleteProgram(this.program);
  }
}
