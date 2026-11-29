// Gubby's drawing style, for the scenery around him: soft pastel fills lit from the top-left,
// blue-violet hatching that follows the form, white marker highlights, a chunky navy ink outline,
// and a few stray cyan sketch lines just off the edge.
import { clamp, rng, type Rand } from "./rand";

export type Pt = [number, number];
export type Tone = { hi: string; base: string; shade: string; hatch: string };

export const INK = "#1c1f4d";
const SKETCH = "rgba(132,200,238,0.9)";
const LIGHT: Pt = [-0.62, -0.78]; // towards the light

export const TONE = {
  periwinkle: { hi: "#f6f7ff", base: "#c5cbf5", shade: "#8b93dc", hatch: "#646cc4" },
  lilac: { hi: "#fbf3ff", base: "#dcc6f5", shade: "#a98adc", hatch: "#8562c2" },
  pink: { hi: "#fff2f8", base: "#f7b6d2", shade: "#e582ad", hatch: "#c8558c" },
  peach: { hi: "#fff6ec", base: "#f9cfa4", shade: "#eea56c", hatch: "#cf7c42" },
  butter: { hi: "#fffbe8", base: "#f8e693", shade: "#eec15c", hatch: "#cc963a" },
  mint: { hi: "#f3fff0", base: "#bfe8b0", shade: "#86c97a", hatch: "#5aa257" },
  sky: { hi: "#f2fbff", base: "#b5ddf6", shade: "#78b5e6", hatch: "#4c8bcd" },
  cloud: { hi: "#ffffff", base: "#f3f4fd", shade: "#cbd0f1", hatch: "#9ca3e0" },
  navy: { hi: "#a7adee", base: "#6e75cb", shade: "#474da0", hatch: "#2c3180" },
  blush: { hi: "#ffffff", base: "#fde6f0", shade: "#f6c4da", hatch: "#e391b8" },
} satisfies Record<string, Tone>;

// ── shapes ───────────────────────────────────────────────────────────────

export function ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0, n = 56): Pt[] {
  const c = Math.cos(rot), s = Math.sin(rot);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return [cx + x * c - y * s, cy + x * s + y * c] as Pt;
  });
}

export function arc(cx: number, cy: number, r: number, a0: number, a1: number, n = 48): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as Pt;
  });
}

/** rounds a polygon's corners (closed) */
export function chaikin(pts: Pt[], iters = 3): Pt[] {
  let p = pts;
  for (let k = 0; k < iters; k++) {
    const out: Pt[] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = out;
  }
  return p;
}

export function star(cx: number, cy: number, R: number, inner = 0.5, rot = -Math.PI / 2): Pt[] {
  return Array.from({ length: 10 }, (_, i) => {
    const rad = i % 2 ? R * inner : R;
    const a = rot + (i * Math.PI) / 5;
    return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad] as Pt;
  });
}

function densify(pts: Pt[], step: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** a hand's wobble: a slow drift along the normal that closes on itself */
function wobble(pts: Pt[], amp: number, r: Rand): Pt[] {
  const n = pts.length;
  const f1 = 2 + Math.floor(r() * 3), f2 = 6 + Math.floor(r() * 4);
  const p1 = r() * 6.283, p2 = r() * 6.283;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    let nx = b[1] - a[1], ny = a[0] - b[0];
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const t = (i / n) * Math.PI * 2;
    const o = amp * (0.65 * Math.sin(t * f1 + p1) + 0.35 * Math.sin(t * f2 + p2));
    return [p[0] + nx * o, p[1] + ny * o] as Pt;
  });
}

function trace(g: CanvasRenderingContext2D, pts: Pt[], closed = true) {
  const n = pts.length;
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  g.beginPath();
  if (closed) {
    const m = mid(pts[n - 1], pts[0]);
    g.moveTo(m[0], m[1]);
    for (let i = 0; i < n; i++) {
      const m2 = mid(pts[i], pts[(i + 1) % n]);
      g.quadraticCurveTo(pts[i][0], pts[i][1], m2[0], m2[1]);
    }
    g.closePath();
  } else {
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i++) {
      const m2 = mid(pts[i], pts[i + 1]);
      g.quadraticCurveTo(pts[i][0], pts[i][1], m2[0], m2[1]);
    }
    g.lineTo(pts[n - 1][0], pts[n - 1][1]);
  }
}

// ── drawing ──────────────────────────────────────────────────────────────

export type Part = {
  pts: Pt[];
  tone: Tone;
  /** ink line drawn over the fill afterwards (0 = only the shared silhouette outline) */
  edge?: number;
  /** left out of the silhouette outline (markings inside a shape) */
  solo?: boolean;
  /** hatching density, 1 = like gubby's body */
  hatch?: number;
  /** hatching direction, fixed or following the form */
  hatchAngle?: number | ((x: number, y: number) => number);
  /** how bright the marker highlight is */
  shine?: number;
  /** stray cyan sketch lines off the edge */
  sketch?: number;
};

/**
 * Draws a group of parts as one ink drawing. `unit` is how many sprite px one px of gubby's art is at the
 * size this sprite is shown, so line weights match his.
 */
export function drawInk(g: CanvasRenderingContext2D, parts: Part[], unit: number, seed: number, shadow = true) {
  const r = rng(seed);
  const u = unit;
  const ink = 3.6 * u;
  const shapes = parts.map((p) => ({ ...p, w: wobble(densify(p.pts, 5 * u), 1.1 * u, r) }));
  g.lineJoin = "round";
  g.lineCap = "round";

  // the shared silhouette: stroke everything double-width, the fills cover the inner half
  g.save();
  if (shadow) {
    g.shadowColor = "rgba(24,36,96,0.2)";
    g.shadowBlur = 9 * u;
    g.shadowOffsetY = 3 * u;
  }
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.lineWidth = ink * 2;
  for (const s of shapes) {
    if (s.solo) continue;
    trace(g, s.w);
    g.stroke();
    g.fill();
  }
  g.restore();
  // a looser second pass so the line reads hand-inked
  g.save();
  g.strokeStyle = INK;
  g.globalAlpha = 0.4;
  g.lineWidth = ink * 2 + 1.8 * u;
  for (const s of shapes) {
    if (s.solo) continue;
    trace(g, wobble(s.w, 1.3 * u, r));
    g.stroke();
  }
  g.restore();

  for (const s of shapes) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of s.w) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const hw = (x1 - x0) / 2 || 1, hh = (y1 - y0) / 2 || 1;

    // base: lit top-left, shaded bottom-right
    trace(g, s.w);
    const gr = g.createLinearGradient(cx + LIGHT[0] * hw, cy + LIGHT[1] * hh, cx - LIGHT[0] * hw, cy - LIGHT[1] * hh);
    gr.addColorStop(0, s.tone.hi);
    gr.addColorStop(0.42, s.tone.base);
    gr.addColorStop(1, s.tone.shade);
    g.fillStyle = gr;
    g.fill();

    g.save();
    g.clip();
    // hatching, thickest on the shadow side
    const n = Math.round(((hw * hh * 4 * 0.75) / (u * u * 38)) * (s.hatch ?? 1));
    g.strokeStyle = s.tone.hatch;
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
      const v = (-(x - cx) / hw) * LIGHT[0] + (-(y - cy) / hh) * LIGHT[1]; // -1 lit … 1 shade
      const p = clamp((v + 0.45) / 1.45);
      if (r() > p * p * 0.95 + 0.05) continue;
      const ha = s.hatchAngle;
      const ang = (typeof ha === "function" ? ha(x, y) : (ha ?? -0.55)) + (r() - 0.5) * 0.28;
      const len = Math.min((7 + r() * 15) * u * (0.6 + p * 0.6), Math.min(hw, hh) * 1.1);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const bend = (r() - 0.5) * len * 0.3;
      g.globalAlpha = 0.14 + r() * 0.38 * p + 0.08;
      g.lineWidth = (0.75 + r() * 0.9) * u;
      g.beginPath();
      g.moveTo(x - (ca * len) / 2, y - (sa * len) / 2);
      g.quadraticCurveTo(x - sa * bend, y + ca * bend, x + (ca * len) / 2, y + (sa * len) / 2);
      g.stroke();
    }
    // darker band hugging the shadow-side edge, like the marker pooling against his outline
    g.globalAlpha = 0.5;
    const rim = g.createLinearGradient(cx + LIGHT[0] * hw, cy + LIGHT[1] * hh, cx - LIGHT[0] * hw, cy - LIGHT[1] * hh);
    rim.addColorStop(0.35, "rgba(0,0,0,0)");
    rim.addColorStop(1, s.tone.hatch);
    g.strokeStyle = rim;
    g.lineWidth = 7 * u;
    trace(g, s.w);
    g.stroke();
    // soft white marker glow and a few quick highlight strokes on the lit side
    const shine = s.shine ?? 1;
    const hx = cx + LIGHT[0] * hw * 0.42, hy = cy + LIGHT[1] * hh * 0.42;
    const glow = g.createRadialGradient(hx, hy, 0, hx, hy, Math.max(hw, hh) * 0.7);
    glow.addColorStop(0, `rgba(255,255,255,${0.6 * shine})`);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    g.globalAlpha = 1;
    g.fillStyle = glow;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.strokeStyle = "#fff";
    for (let k = 0, m = 2 + Math.floor(r() * 3); k < m; k++) {
      const x = hx + (r() - 0.5) * hw * 0.6, y = hy + (r() - 0.5) * hh * 0.5;
      const len = (5 + r() * 10) * u;
      g.globalAlpha = (0.55 + r() * 0.35) * Math.min(1, shine);
      g.lineWidth = (1.6 + r() * 1.6) * u;
      g.beginPath();
      g.moveTo(x - len * 0.5, y + len * 0.3);
      g.lineTo(x + len * 0.5, y - len * 0.3);
      g.stroke();
    }
    g.restore();

    if (s.edge) {
      g.save();
      g.strokeStyle = INK;
      g.lineWidth = ink * s.edge;
      trace(g, s.w);
      g.stroke();
      g.restore();
    }
  }

  // stray cyan sketch lines just outside the silhouette
  g.save();
  g.strokeStyle = SKETCH;
  g.lineWidth = 1.5 * u;
  for (const s of shapes) {
    const pts = s.w;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) {
      cx += x;
      cy += y;
    }
    cx /= pts.length;
    cy /= pts.length;
    for (let k = 0; k < (s.sketch ?? 0); k++) {
      const start = Math.floor(r() * pts.length);
      const span = Math.max(4, Math.floor(pts.length * (0.08 + r() * 0.1)));
      const off = (3.5 + r() * 3) * u;
      const line: Pt[] = [];
      for (let j = 0; j < span; j++) {
        const [x, y] = pts[(start + j) % pts.length];
        const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1;
        line.push([x + (dx / l) * off, y + (dy / l) * off]);
      }
      g.globalAlpha = 0.6 + r() * 0.3;
      trace(g, line, false);
      g.stroke();
    }
  }
  g.restore();
}

/** a plain ink stroke along an open path (antennae, little marks) */
export function inkLine(g: CanvasRenderingContext2D, pts: Pt[], width: number) {
  g.save();
  g.strokeStyle = INK;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  trace(g, pts, false);
  g.stroke();
  g.restore();
}

/** sprite px per px of gubby's art, for a sprite `spriteW` wide shown at `widthGH` × gubby's height */
export const inkUnit = (spriteW: number, widthGH: number) => spriteW / widthGH / 394;
