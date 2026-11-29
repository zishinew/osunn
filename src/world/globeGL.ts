// The globe: a single fragment shader ray-casts a sphere on a flat quad (no three.js, no 3D library).
// Lighting uses the knit/felt height map, so the stitches catch light as the planet turns.
import type { GlobeTexture } from "./globeAssets";

const VERT = `#version 300 es
out vec2 v_p;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_p = p * 2.0 - 1.0;
  gl_Position = vec4(v_p, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 v_p;
out vec4 o;
uniform sampler2D u_alb;
uniform sampler2D u_h;
uniform float u_rot;
uniform float u_px;      // canvas pixels per unit radius
uniform vec2 u_size;     // texture size
uniform mat3 u_view;     // globe → view (tilt + roll), spin applied separately
uniform vec4 u_sh[4];    // gubby's shadow: body + feet ellipses (centre xy, radii zw) in quad space
uniform float u_shRot;   // ellipse tilt (radians)
uniform float u_shK;     // shadow strength (fades while he hops)

const float PI = 3.14159265;
const float PAD = 1.035;

vec3 srgb2lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 lin2srgb(vec3 c) { return pow(c, vec3(1.0 / 2.2)); }

mat3 spinY(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
}

void main() {
  vec2 p = v_p * PAD;
  float r = length(p);
  float ang = atan(p.y, p.x);

  // fuzzy yarn silhouette
  float fz = texture(u_h, vec2(ang / (2.0 * PI) * 9.0, 0.31)).r * 0.6
           + texture(u_h, vec2(ang / (2.0 * PI) * 23.0, 0.67)).r * 0.4;
  float edge = 1.0 + (fz - 0.35) * 0.014;
  float aa = 1.2 / u_px;
  float alpha = 1.0 - smoothstep(edge - aa, edge + aa, r);
  // faint halo of loose fibres just outside the edge
  float halo = (1.0 - smoothstep(1.0, 1.0 + 0.02 + fz * 0.015, r)) * step(1.0, r) * 0.35 * fz;
  alpha = max(alpha, halo);
  if (alpha <= 0.002) discard;

  vec2 q = p * (min(r, 0.9995) / max(r, 1e-5));
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  vec3 nv = vec3(q, z);                 // view-space normal
  mat3 M = u_view * spinY(u_rot);       // globe → view
  vec3 ng = transpose(M) * nv;          // globe-space position on the sphere
  float lat = asin(clamp(ng.y, -1.0, 1.0));
  float lon = atan(ng.x, ng.z);
  vec2 tc = vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI);

  // texture gradients without the seam at lon = ±180°
  vec2 dx = dFdx(tc), dy = dFdy(tc);
  dx.x -= floor(dx.x + 0.5);
  dy.x -= floor(dy.x + 0.5);

  vec3 alb = srgb2lin(textureGrad(u_alb, tc, dx, dy).rgb);
  float h = textureGrad(u_h, tc, dx, dy).r;

  // bumps from the height map (step ≈ one screen pixel's worth of texels)
  float foot = max(1.0, max(length(dx * u_size), length(dy * u_size)));
  vec2 du = vec2(foot / u_size.x, 0.0), dv = vec2(0.0, foot / u_size.y);
  float hx = textureGrad(u_h, tc + du, dx, dy).r - textureGrad(u_h, tc - du, dx, dy).r;
  float hy = textureGrad(u_h, tc - dv, dx, dy).r - textureGrad(u_h, tc + dv, dx, dy).r;
  vec3 east = M * vec3(cos(lon), 0.0, -sin(lon));
  vec3 north = M * vec3(-sin(lat) * sin(lon), cos(lat), -sin(lat) * cos(lon));
  float bump = 1.6 / foot;
  vec3 n = normalize(nv - bump * (hx * east / max(cos(lat), 0.2) + hy * north));

  // fabric lighting: soft key from the top-left, cool fill, sky/ground ambient, velvet sheen
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L = normalize(vec3(-0.55, 0.62, 0.58));
  vec3 F = normalize(vec3(0.85, -0.15, 0.45));
  float ndl = dot(n, L);
  float key = clamp((ndl + 0.2) / 1.2, 0.0, 1.0);
  key = key * key * (3.0 - 2.0 * key);
  float fill = clamp(dot(n, F), 0.0, 1.0);
  float sky = 0.5 + 0.5 * n.y;
  float cavity = mix(0.55, 1.0, smoothstep(0.04, 0.5, h));
  float rim = pow(1.0 - clamp(dot(nv, V), 0.0, 1.0), 3.0);
  float sheen = rim * clamp(ndl + 0.5, 0.0, 1.0);
  float spec = pow(clamp(dot(n, normalize(L + V)), 0.0, 1.0), 28.0) * 0.05;

  vec3 col = alb * (
      vec3(1.0, 0.95, 0.86) * key * 1.12
    + vec3(0.36, 0.5, 0.66) * fill * 0.35
    + mix(vec3(0.09, 0.12, 0.12), vec3(0.32, 0.42, 0.55), sky) * 0.55
  ) * cavity;
  col += alb * vec3(0.75, 0.9, 1.0) * sheen * 0.9 + spec;
  // the planet's own shadow side falls off softly
  col *= mix(0.55, 1.0, smoothstep(-0.65, 0.35, dot(nv, L)));

  col = lin2srgb(col);

  // gubby's shadow lying on the knit: a soft footprint, darker right under each foot
  if (u_shK > 0.0) {
    float cs = cos(u_shRot), sn = sin(u_shRot);
    mat2 R = mat2(cs, -sn, sn, cs);
    float sh = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 d = (R * (p - u_sh[i].xy)) / u_sh[i].zw;
      // body: a solid-ish patch with a soft edge; feet: small dark contact spots
      float k = i == 0 ? 0.6 * (1.0 - smoothstep(0.62, 1.04, length(d)))
                       : 0.6 * (1.0 - smoothstep(0.3, 1.0, length(d)));
      sh = 1.0 - (1.0 - sh) * (1.0 - k);
    }
    // in display space so it reads as a proper dark patch, slightly cool like LBP shadows
    col *= 1.0 - sh * u_shK * vec3(0.92, 0.88, 0.78);
  }

  o = vec4(col * alpha, alpha);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(s) ?? "shader error";
    gl.deleteShader(s);
    throw new Error(message);
  }
  return s;
}

/** Compile a shader pair and release the individual shaders once linked. */
export function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!;
  const shaders: WebGLShader[] = [];
  try {
    shaders.push(compile(gl, gl.VERTEX_SHADER, vertex));
    shaders.push(compile(gl, gl.FRAGMENT_SHADER, fragment));
    for (const shader of shaders) gl.attachShader(program, shader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link error");
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  } finally {
    for (const shader of shaders) gl.deleteShader(shader);
  }
}

/**
 * Start compiling and linking a shader pair without waiting for it. With KHR_parallel_shader_compile the driver
 * works in the background and `linked` polls for it, so the page keeps drawing meanwhile (the globe's big
 * fragment shader took ~0.25s to compile and blocked the launch).
 */
function startProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  // ask for the extension first: getExtension is a round trip to the GPU process, and after linkProgram it
  // would sit and wait for the whole compile to finish
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram()!;
  const shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, src]) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(program, s);
    return s;
  });
  gl.linkProgram(program);
  const linked = async () => {
    if (parallel) while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16));
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = shaders.map((s) => gl.getShaderInfoLog(s)).join("\n") + (gl.getProgramInfoLog(program) ?? "");
      throw new Error(log.trim() || "shader link error");
    }
    for (const s of shaders) gl.deleteShader(s);
  };
  return { program, linked };
}

const TILT = -0.22; // north pole leans away, so the mid-latitudes ride over the top
const ROLL = -0.08; // axis leans a little, like a desk globe

/** rotation matrix (column-major) for tilt about x then roll about z */
function viewMatrix() {
  const ct = Math.cos(TILT), st = Math.sin(TILT);
  const cr = Math.cos(ROLL), sr = Math.sin(ROLL);
  // Rx(tilt): rotates +y toward +z (pole toward viewer)
  const Rx = [1, 0, 0, 0, ct, st, 0, -st, ct];
  const Rz = [cr, sr, 0, -sr, cr, 0, 0, 0, 1];
  const m = new Float32Array(9);
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 3; r++) {
      let v = 0;
      for (let k = 0; k < 3; k++) v += Rz[k * 3 + r] * Rx[c * 3 + k];
      m[c * 3 + r] = v;
    }
  return m;
}

export class GlobeGL {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  /** resolves once the shaders are ready; setTexture waits for it */
  readonly compiled: Promise<void>;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private ready = false;
  private textures: WebGLTexture[] = [];
  private texSize: [number, number] = [1, 1];
  private shadow = { e: new Float32Array(16), rot: 0, k: 0 };
  size = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error("webgl2 unavailable");
    this.gl = gl;
    gl.clearColor(0, 0, 0, 0);
    const { program: p, linked } = startProgram(gl, VERT, FRAG);
    this.prog = p;
    this.compiled = linked().then(() => {
      gl.useProgram(p);
      for (const n of ["u_alb", "u_h", "u_rot", "u_px", "u_size", "u_view", "u_sh", "u_shRot", "u_shK"])
        this.u[n] = gl.getUniformLocation(p, n);
      gl.uniform1i(this.u.u_alb, 0);
      gl.uniform1i(this.u.u_h, 1);
      gl.uniformMatrix3fv(this.u.u_view, false, viewMatrix());
      gl.bindVertexArray(gl.createVertexArray());
    });
  }

  get maxTexture() {
    return this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number;
  }

  setTexture(t: GlobeTexture) {
    const gl = this.gl;
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    // swapping in a sharper texture: let the GPU drop the old pair
    for (const old of this.textures) gl.deleteTexture(old);
    this.textures = [];
    const upload = (unit: number, src: TexImageSource) => {
      const tex = gl.createTexture()!;
      this.textures.push(tex);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    };
    upload(0, t.albedo);
    upload(1, t.height);
    // the GPU has its own copy now
    for (const src of [t.albedo, t.height]) if (src instanceof ImageBitmap) src.close();
    this.texSize = [t.w, t.h];
    this.ready = true;
  }

  resize(px: number) {
    px = Math.max(16, Math.round(px));
    if (px === this.size) return;
    this.size = px;
    this.canvas.width = px;
    this.canvas.height = px;
    this.gl.viewport(0, 0, px, px);
  }

  /**
   * Shadow ellipses in CSS px relative to the canvas' top-left: [cx, cy, rx, ry] each (body first, then feet).
   * `rot` is the on-screen tilt in radians (counter-clockwise), `k` the strength 0..1.
   */
  setShadow(ellipses: [number, number, number, number][], cssSize: number, rot: number, k: number) {
    const q = (2 * 1.035) / cssSize;
    ellipses.slice(0, 4).forEach(([cx, cy, rx, ry], i) => {
      this.shadow.e.set([(cx * 2) / cssSize - 1, 1 - (cy * 2) / cssSize, rx * q, ry * q].map((v, j) => (j < 2 ? v * 1.035 : v)), i * 4);
    });
    this.shadow.rot = rot;
    this.shadow.k = k;
  }

  /** rotation in turns */
  draw(rot: number) {
    const gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.ready) return;
    gl.useProgram(this.prog);
    gl.uniform1f(this.u.u_rot, rot * Math.PI * 2);
    gl.uniform1f(this.u.u_px, this.size / 2 / 1.035);
    gl.uniform2f(this.u.u_size, this.texSize[0], this.texSize[1]);
    gl.uniform4fv(this.u.u_sh, this.shadow.e);
    gl.uniform1f(this.u.u_shRot, this.shadow.rot);
    gl.uniform1f(this.u.u_shK, this.shadow.k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
