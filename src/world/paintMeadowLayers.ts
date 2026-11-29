import { canvas, clamp, ctx2d, lerp, rng } from "../art/rand";
import { css, flowerDab, grassStroke, MEADOW_FLOWERS, MEADOW_GREENS, MEADOW_HAZE_COLOR, meadowHaze, meadowStrokeScale, type RGB } from "./paintSky";

type Plot = { x: number; ground: number; size: number; seed: number; shrub?: { spread: number; height: number } };
type Scene = { horizon: number; height: number; scale: number };
type Branch = { x: number; y: number; rx: number; ry: number; lit: number };

const LEAF_SHADE: RGB = [43, 103, 43];
const LEAF_LIGHT: RGB = [151, 208, 83];

function leafColor(light: number, haze: number) {
  const t = clamp(light);
  return LEAF_SHADE.map((ch, i) => lerp(lerp(ch, LEAF_LIGHT[i], t), MEADOW_HAZE_COLOR[i], haze)) as RGB;
}

function clusters(x: number, ground: number, width: number, height: number, seed: number) {
  const random = rng(seed);
  const result: Branch[] = [];
  const lean = (random() - 0.5) * 0.88;
  for (let i = 0; i < 13; i++) {
    const u = (i - 6) / 7;
    const crown = (1 - Math.abs(u) ** 1.9) * (0.46 + 0.25 * random() + u * lean);
    result.push({
      x: x + (u * 0.43 + (random() - 0.5) * 0.085) * width,
      y: ground - (0.13 + crown * (0.48 + random() * 0.36)) * height,
      rx: (0.105 + random() * 0.072) * width,
      ry: (0.21 + random() * 0.23) * height,
      lit: 0.36 + 0.24 * crown - 0.12 * u + random() * 0.17,
    });
  }
  return result.sort((a, b) => a.y - b.y);
}

/** Paint the shrub with shaded washes first, then make its edge with strokes of leaf color. */
function paintShrub(g: CanvasRenderingContext2D, scene: Scene, x: number, y: number, width: number, height: number, seed: number, rear: boolean) {
  const { scale, horizon } = scene;
  const pad = Math.ceil(Math.max(scale * 4, width * 0.08));
  const patch = canvas(Math.ceil(width + pad * 2), Math.ceil(height + pad * 2));
  const brush = ctx2d(patch, true); // CPU, like the layers it's drawn into
  const ground = height + pad;
  const top = y - ground;
  const branches = clusters(patch.width / 2, ground, width, height, seed);
  const hazeAt = (localY: number) => meadowHaze(top + localY, horizon, scale) * (rear ? 0.78 : 0.52);

  for (const b of branches) {
    const haze = hazeAt(b.y);
    brush.save();
    brush.translate(b.x, b.y);
    brush.scale(b.rx, b.ry);
    const wash = brush.createRadialGradient(-0.29, -0.36, 0.02, 0, 0, 1);
    wash.addColorStop(0, css(leafColor(b.lit + 0.28, haze)));
    wash.addColorStop(0.53, css(leafColor(b.lit + 0.05, haze), 1, 0.97));
    wash.addColorStop(0.83, css(leafColor(b.lit - 0.16, haze), 1, 0.72));
    wash.addColorStop(1, css(leafColor(b.lit - 0.20, haze), 1, 0));
    brush.fillStyle = wash;
    brush.fillRect(-1.05, -1.05, 2.1, 2.1);
    brush.restore();
  }

  const random = rng(seed + 41);
  brush.lineCap = "round";
  for (const b of branches) {
    const count = Math.ceil((b.rx * b.ry) / (scale * scale * 7));
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * 1.04;
      const dx = Math.cos(angle) * radius, dy = Math.sin(angle) * radius;
      const px = b.x + dx * b.rx, py = b.y + dy * b.ry;
      const light = b.lit - 0.30 * dy - 0.12 * dx + (random() - 0.45) * 0.44;
      const length = (1.3 + random() ** 1.3 * 5.0) * scale;
      const tangent = Math.atan2(dy * b.ry, dx * b.rx) + Math.PI / 2 + (random() - 0.5) * 1.38;
      const vx = Math.cos(tangent) * length;
      const vy = Math.sin(tangent) * length;
      brush.strokeStyle = css(leafColor(light, hazeAt(py)), 1, 0.31 + random() * 0.54);
      brush.lineWidth = (0.72 + random() * 2.0) * scale;
      brush.beginPath();
      brush.moveTo(px, py);
      brush.quadraticCurveTo(px + vx * 0.42, py + vy * 0.38 - scale * 0.7, px + vx, py + vy);
      brush.stroke();
    }
  }

  // Lose the roots into the same field that is visible beneath the plant.
  brush.globalCompositeOperation = "destination-in";
  const fade = brush.createLinearGradient(0, ground - height * 0.24, 0, ground + pad);
  fade.addColorStop(0, "#fff");
  fade.addColorStop(0.64, "#ffffffb0");
  fade.addColorStop(1, "#fff0");
  brush.fillStyle = fade;
  brush.fillRect(0, 0, patch.width, patch.height);

  g.save();
  g.filter = `blur(${(rear ? 1.85 : 0.87) * scale}px)`;
  g.drawImage(patch, x - patch.width / 2, top);
  g.restore();
}

function paintFooting(g: CanvasRenderingContext2D, scene: Scene, plot: Plot) {
  const { x, ground, size, seed } = plot;
  const { scale, horizon, height } = scene;
  const depth = clamp((ground - horizon) / Math.max(1, height - horizon));
  const random = rng(seed + 120);
  const tufts = [-0.79, -0.48, -0.03, 0.25, 0.63, 0.81];

  // Blades and flowers go onto a patch that is blurred once as it's laid down. (Each draw through the blur
  // filter costs a full-canvas blur pass, and these ~370 of them stalled the launch for over a second.)
  const blur = 0.58 * scale;
  const pad = Math.ceil(blur * 3);
  const left = Math.floor(x - size - 24 * scale) - pad;
  const top = Math.floor(ground - size * 0.22 - 24 * scale) - pad;
  const patch = canvas(Math.ceil(x + size + 24 * scale) + pad - left, Math.ceil(ground + size * 0.18 + 8 * scale) + pad - top);
  const brush = ctx2d(patch, true);
  brush.translate(-left, -top);
  brush.lineCap = "round";
  const blades = plot.shrub ? 84 : 35;
  for (let i = 0; i < blades; i++) {
    const tuft = tufts[i % tufts.length];
    const u = tuft + (random() - 0.5) * 0.30;
    const px = x + u * size;
    const py = ground + (random() * 0.21 - 0.13 + Math.sin(tuft * 11) * 0.064) * size;
    const length = (2 + depth * depth * 6 + random() ** 1.7 * 11) * scale;
    const col = MEADOW_GREENS[(random() * MEADOW_GREENS.length) | 0];
    brush.strokeStyle = css(col, 0.87 + random() * 0.15, 0.31 + random() * 0.46);
    brush.lineWidth = (0.55 + random() * 1.9) * scale;
    grassStroke(brush, px, py, length, (random() - 0.5) * 0.78 + u * 0.35);
  }
  const flowers = plot.shrub ? 7 : 3;
  for (let i = 0; i < flowers; i++) {
    const direction = i % 2 ? 1 : -1;
    const px = x + direction * (0.37 + random() * 0.5) * size;
    const py = ground + (random() * 0.18 - 0.07) * size;
    const [color] = MEADOW_FLOWERS[(i + seed) % MEADOW_FLOWERS.length];
    const radius = (0.6 + 1.6 * depth + random() * 1.0) * scale;
    flowerDab(brush, px, py, radius, random() * 6, css(color, 0.99, 0.63 + random() * 0.19), scale);
  }
  g.save();
  g.filter = `blur(${blur}px)`;
  g.drawImage(patch, left, top);
  g.restore();
}

/** Field, rear foliage, characters, then leaves and grasses that pass in front of their feet. */
export function paintMeadowLayers(rear: HTMLCanvasElement, front: HTMLCanvasElement, width: number, height: number, horizon: number, plots: Plot[]) {
  rear.width = front.width = width;
  rear.height = front.height = height;
  // CPU canvases: the grass blades are each drawn through a blur filter, ~400 blur passes that froze the
  // screen for ~0.7s on the GPU (see ctx2d)
  const back = ctx2d(rear, true), near = ctx2d(front, true);
  const scene = { horizon, height, scale: meadowStrokeScale(width, height) };

  for (const plot of plots) {
    const { x, ground, size, seed, shrub } = plot;
    if (shrub) {
      back.save();
      back.translate(x + size * 0.13, ground + size * 0.027);
      back.scale(size * 1.08, size * 0.12);
      const shade = back.createRadialGradient(0, 0, 0, 0, 0, 1);
      shade.addColorStop(0, "#21442754");
      shade.addColorStop(0.53, "#30572c28");
      shade.addColorStop(1, "#30572c00");
      back.fillStyle = shade;
      back.fillRect(-1, -1, 2, 2);
      back.restore();

      const { spread, height: tall } = shrub;
      paintShrub(back, scene, x + size * spread, ground, size * 1.83, size * (tall + 0.22), seed, true);
      paintShrub(near, scene, x - size * spread * 0.28, ground + size * 0.034, size * 1.69, size * tall, seed + 61, false);
    }
    paintFooting(near, scene, plot);
  }
}
