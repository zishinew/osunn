// The backdrop, painted stroke by stroke on canvas: a soft paper sky, a hazy horizon, a flowery meadow,
// and one big cumulus bank. Palette follows the LBP collage look (cyan sky, warm white cloud, bright grass).
import { canvas, ctx2d, rng } from "../art/rand";

export type RGB = [number, number, number];

export const MEADOW_GREENS: RGB[] = [
  [78, 160, 36], [98, 186, 40], [124, 204, 56], [150, 218, 74], [64, 142, 34], [176, 228, 96], [108, 178, 44],
];
export const MEADOW_FLOWERS: [RGB, number][] = [
  [[250, 250, 242], 0.3], [[246, 150, 200], 0.34], [[250, 222, 90], 0.2], [[206, 160, 244], 0.16],
];
export const MEADOW_HAZE_COLOR: RGB = [226, 242, 250];
const HAZE_SKY = 60, HAZE_FIELD = 70, HAZE_PEAK = 0.45, HAZE_ALPHA = 0.42;

export const meadowStrokeScale = (width: number, height: number) => Math.max(width, height) / 1400;
export const meadowHaze = (y: number, horizon: number, scale: number) => {
  const t = (y - horizon + HAZE_SKY * scale) / ((HAZE_SKY + HAZE_FIELD) * scale);
  return HAZE_ALPHA * Math.max(0, Math.min(t / HAZE_PEAK, (1 - t) / (1 - HAZE_PEAK)));
};

const SKY: [number, RGB][] = [
  [0, [26, 132, 214]],
  [0.5, [56, 164, 232]],
  [0.88, [124, 202, 244]],
  [1, [176, 226, 248]],
];

function ramp(stops: [number, RGB][], t: number): RGB {
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i];
    const [t0, c0] = stops[i - 1];
    if (t <= t1) {
      const k = Math.max(0, (t - t0) / (t1 - t0));
      return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
    }
  }
  return stops[stops.length - 1][1];
}

export const css = (c: RGB, k = 1, a = 1) =>
  `rgba(${Math.min(255, c[0] * k) | 0},${Math.min(255, c[1] * k) | 0},${Math.min(255, c[2] * k) | 0},${a})`;

export function grassStroke(g: CanvasRenderingContext2D, x: number, y: number, length: number, lean: number) {
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + lean * length * 0.3, y - length * 0.6, x + lean * length, y - length);
  g.stroke();
}

export function flowerDab(g: CanvasRenderingContext2D, x: number, y: number, radius: number, angle: number, color: string, scale: number) {
  g.fillStyle = color;
  if (radius < 1.6 * scale) {
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fill();
    return;
  }
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2 + angle;
    g.beginPath();
    g.arc(x + Math.cos(a) * radius * 0.7, y + Math.sin(a) * radius * 0.45, radius * 0.55, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "rgba(246,214,96,0.95)";
  g.beginPath();
  g.arc(x, y, radius * 0.32, 0, Math.PI * 2);
  g.fill();
}

function addGrain(g: CanvasRenderingContext2D, w: number, h: number, amount: number, seed: number) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const r = rng(seed);
  for (let i = 0; i < d.length; i += 4) {
    const v = (r() - 0.5) * amount * 2;
    d[i] += v;
    d[i + 1] += v;
    d[i + 2] += v;
  }
  g.putImageData(img, 0, 0);
}

/** sky + horizon + meadow. `hz` is the horizon height in canvas px. */
export function paintBackdrop(c: HTMLCanvasElement, w: number, h: number, hz: number) {
  c.width = w;
  c.height = h;
  const g = ctx2d(c);
  const r = rng(11);
  const s = meadowStrokeScale(w, h);

  // ── sky ──
  const sky = g.createLinearGradient(0, 0, 0, hz);
  for (const [t, col] of SKY) sky.addColorStop(t, css(col));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, hz + 2);

  // paper: soft stains and a few watercolour rings
  for (let i = 0; i < 40; i++) {
    const x = r() * w, y = r() * hz;
    const rad = (0.06 + r() * 0.2) * Math.max(w, h);
    const light = r() < 0.5;
    const rg = g.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, light ? "rgba(255,255,255,0.045)" : "rgba(10,60,110,0.035)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 7; i++) {
    const x = r() * w, y = r() * hz * 0.8;
    const rad = (40 + r() * 140) * s;
    g.lineWidth = (3 + r() * 8) * s;
    g.strokeStyle = r() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(20,80,130,0.03)";
    g.beginPath();
    g.ellipse(x, y, rad, rad * (0.85 + r() * 0.3), r() * 3, 0, Math.PI * 2);
    g.stroke();
  }
  // faint brush streaks
  g.lineCap = "round";
  for (let i = 0, n = Math.round((w * hz) / 260); i < n; i++) {
    const y = r() * hz, x = r() * w;
    const len = (20 + r() * r() * 140) * s;
    g.strokeStyle = css(ramp(SKY, y / hz), 1 + (r() - 0.5) * 0.08, 0.1 + r() * 0.1);
    g.lineWidth = (0.8 + r() * 2) * s;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len, y + (r() - 0.5) * 4 * s);
    g.stroke();
  }

  // ── distant tree line, blurred ──
  g.save();
  g.filter = `blur(${2.2 * s}px)`;
  g.fillStyle = "rgb(34,120,62)";
  g.beginPath();
  g.moveTo(0, hz + 10 * s);
  for (let x = 0; x <= w; x += 6 * s) {
    const bump = Math.sin((x * 0.011) / s) * 3 + Math.sin((x * 0.037) / s + 2) * 2 + Math.sin((x * 0.09) / s) * 1.2;
    g.lineTo(x, hz - (3 + bump) * s);
  }
  g.lineTo(w, hz + 12 * s);
  g.closePath();
  g.fill();
  g.restore();

  // ── meadow ──
  const mh = h - hz;
  const field = g.createLinearGradient(0, hz, 0, h);
  field.addColorStop(0, "rgb(62,156,58)");
  field.addColorStop(0.18, "rgb(84,180,44)");
  field.addColorStop(0.6, "rgb(102,196,48)");
  field.addColorStop(1, "rgb(116,204,56)");
  g.fillStyle = field;
  g.fillRect(0, hz + 2 * s, w, mh);

  type Blade = { x: number; y: number; t: number; c: RGB; lean: number };
  const blades: Blade[] = [];
  for (let i = 0, n = Math.round((w * mh) / (14 * s * s)); i < n; i++) {
    const t = Math.pow(r(), 0.75);
    blades.push({ x: r() * w, y: hz + t * mh, t, c: MEADOW_GREENS[(r() * MEADOW_GREENS.length) | 0], lean: (r() - 0.5) * 0.7 });
  }
  blades.sort((a, b) => a.y - b.y);
  for (const b of blades) {
    const len = (1.5 + b.t * b.t * 26 + r() * 4 * b.t) * s;
    g.strokeStyle = css(b.c, 0.92 + r() * 0.16, 0.55 + b.t * 0.35);
    g.lineWidth = (0.6 + b.t * 2.4) * s;
    grassStroke(g, b.x, b.y, len, b.lean);
  }

  // flowers: tiny dots far away, little five-petal blooms up close
  const pick = () => {
    let x = r();
    for (const [c, p] of MEADOW_FLOWERS) if ((x -= p) < 0) return c;
    return MEADOW_FLOWERS[0][0];
  };
  for (let i = 0, n = Math.round((w * mh) / (240 * s * s)); i < n; i++) {
    const t = Math.pow(r(), 0.9);
    const x = r() * w, y = hz + t * mh;
    const c = pick();
    const rad = (0.5 + t * t * 4.2) * s;
    flowerDab(g, x, y, rad, i, css(c, 1, 0.75 + t * 0.25), s);
  }

  // depth of field: the far field and the very front go soft
  const soft = canvas(w, h);
  const sg = ctx2d(soft);
  sg.filter = `blur(${3 * s}px)`;
  sg.drawImage(c, 0, 0);
  sg.filter = "none";
  sg.globalCompositeOperation = "destination-in";
  const dof = sg.createLinearGradient(0, hz - 4 * s, 0, h);
  dof.addColorStop(0, "rgba(0,0,0,1)");
  dof.addColorStop(0.3, "rgba(0,0,0,0.6)");
  dof.addColorStop(1, "rgba(0,0,0,0.75)");
  sg.fillStyle = dof;
  sg.fillRect(0, 0, w, h);
  g.drawImage(soft, 0, 0);

  // haze where the field meets the sky
  const haze = g.createLinearGradient(0, hz - HAZE_SKY * s, 0, hz + HAZE_FIELD * s);
  haze.addColorStop(0, "rgba(232,244,248,0)");
  haze.addColorStop(HAZE_PEAK, css(MEADOW_HAZE_COLOR, 1, HAZE_ALPHA));
  haze.addColorStop(1, "rgba(232,244,248,0)");
  g.fillStyle = haze;
  g.fillRect(0, hz - HAZE_SKY * s, w, (HAZE_SKY + HAZE_FIELD) * s);

  addGrain(g, w, h, 2.5, 5);
}

type Puff = { x: number; y: number; r: number };

/** one big cumulus bank: a tall tower left of centre, stepping down to the right, bottom lost in haze */
export function paintCloudBank(seed = 1, W = 1600, H = 600) {
  const c = canvas(W, H);
  const g = ctx2d(c);
  const r = rng(seed * 131 + 7);
  const baseY = H * 0.94;

  const bell = (t: number, m: number, sd: number) => Math.exp(-(((t - m) / sd) ** 2));
  const profile = (t: number) =>
    (0.3 + 0.62 * bell(t, 0.44, 0.17) + 0.32 * bell(t, 0.78, 0.09) + 0.18 * bell(t, 0.16, 0.1)) *
    Math.min(1, t / 0.07, (1 - t) / 0.07);

  const puffs: Puff[] = [];
  // the silhouette: puffs riding the profile
  for (let i = 0; i < 46; i++) {
    const t = 0.03 + (i / 45) * 0.94 + (r() - 0.5) * 0.015;
    const top = baseY - profile(t) * H * 0.88;
    const rad = H * (0.05 + r() * r() * 0.16) * (0.6 + profile(t) * 0.6);
    puffs.push({ x: t * W, y: top + rad * (0.8 + r() * 0.4), r: rad });
  }
  // fill below the silhouette
  for (let i = 0; i < 90; i++) {
    const t = 0.04 + r() * 0.92;
    const top = baseY - profile(t) * H * 0.88;
    const y = top + (baseY - top) * (0.25 + r() * 0.8);
    puffs.push({ x: t * W, y, r: H * (0.09 + r() * 0.1) });
  }

  const inside = (x: number, y: number) => {
    let best = -1e9;
    let p = puffs[0];
    for (const q of puffs) {
      const d = q.r - Math.hypot(x - q.x, y - q.y);
      if (d > best) {
        best = d;
        p = q;
      }
    }
    return { d: best, p };
  };

  // warm white highlights, pinkish mid-tones, cool lavender shadows
  const TONES: [number, RGB][] = [
    [0, [188, 196, 226]],
    [0.4, [234, 222, 236]],
    [0.7, [252, 240, 242]],
    [1, [255, 253, 250]],
  ];
  const L = { x: -0.35, y: -0.94 };
  const tone = (x: number, y: number, p: Puff) => {
    const lit = ((x - p.x) * L.x + (y - p.y) * L.y) / p.r;
    const height = 1 - Math.max(0, Math.min(1, (baseY - y) / (H * 0.8))); // lower = greyer
    return Math.max(0, Math.min(1, 0.72 + lit * 0.32 - height * 0.3));
  };

  // body: overlapping shaded puffs, softened
  g.save();
  g.filter = "blur(3px)";
  const order = [...puffs].sort((a, b) => b.y - a.y); // back to front: lower puffs first
  for (const p of order) {
    const hx = p.x - p.r * 0.35, hy = p.y - p.r * 0.5;
    const rg = g.createRadialGradient(hx, hy, p.r * 0.05, p.x, p.y, p.r);
    const top = tone(hx, hy, p), bot = tone(p.x + p.r * 0.3, p.y + p.r * 0.7, p);
    rg.addColorStop(0, css(ramp(TONES, top)));
    rg.addColorStop(0.7, css(ramp(TONES, (top + bot) / 2)));
    rg.addColorStop(1, css(ramp(TONES, bot)));
    g.fillStyle = rg;
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // soft paint dabs that follow each puff
  g.lineCap = "round";
  for (let i = 0, n = Math.round((W * H) / 40); i < n; i++) {
    const x = r() * W, y = r() * H;
    const { d, p } = inside(x, y);
    if (d < -3) continue;
    const tn = Math.max(0, Math.min(1, tone(x, y, p) + (r() - 0.5) * 0.18));
    const ang = Math.atan2(y - p.y, x - p.x) + Math.PI / 2 + (r() - 0.5) * 0.6;
    const len = 4 + r() * 10;
    g.strokeStyle = css(ramp(TONES, tn), 1, (0.12 + r() * 0.22) * Math.min(1, (d + 3) / 10));
    g.lineWidth = 1.5 + r() * 3;
    g.beginPath();
    g.moveTo(x - Math.cos(ang) * len * 0.5, y - Math.sin(ang) * len * 0.5);
    g.lineTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5);
    g.stroke();
  }

  // printed halftone dots, like the cloud was cut out of a magazine
  g.save();
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(214,160,186,0.05)";
  const step = 7;
  for (let y = 0; y < H; y += step) {
    for (let x = (y / step) % 2 ? step / 2 : 0; x < W; x += step) {
      g.beginPath();
      g.arc(x, y, 1.35, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();

  // the bottom melts into the horizon haze
  g.save();
  g.globalCompositeOperation = "destination-in";
  const fade = g.createLinearGradient(0, H * 0.7, 0, H);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, W, H);
  g.restore();
  return c;
}

/** fine paper grain as a data URL, for an overlay that ties the art together */
export function grainURL(size = 220) {
  const c = canvas(size, size);
  const g = ctx2d(c);
  const img = g.createImageData(size, size);
  const r = rng(77);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}
