// Procedural fabric for the globe: knit stitches (colour + height) and felt fibres.
import { canvas, ctx2d, rng, shadeHex } from "./rand";

const SW = 64;
const SH = 84; // one stitch cell is 64x64; the loops overhang the rows above/below

function loops(g: CanvasRenderingContext2D, paint: (rx: number, ry: number, arm: number) => void) {
  const cx = SW / 2;
  const cy = SH / 2 + 2;
  for (const arm of [-1, 1]) {
    g.save();
    g.translate(cx + arm * SW * 0.215, cy);
    g.rotate(arm * 0.5);
    paint(SW * 0.25, SH * 0.42, arm);
    g.restore();
  }
}

let colourSprite: HTMLCanvasElement | null = null;
let heightSprite: HTMLCanvasElement | null = null;

/** grayscale colour of a stitch: mostly flat yarn with fibre streaks (lighting comes from the height map) */
function stitchColour() {
  if (colourSprite) return colourSprite;
  const c = canvas(SW, SH);
  const g = ctx2d(c);
  const r = rng(3);
  loops(g, (rx, ry) => {
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    const across = g.createLinearGradient(-rx, 0, rx, 0);
    across.addColorStop(0, "rgb(150,150,150)");
    across.addColorStop(0.3, "rgb(238,238,238)");
    across.addColorStop(0.55, "rgb(255,255,255)");
    across.addColorStop(1, "rgb(160,160,160)");
    g.fillStyle = across;
    g.fill();
    g.clip();
    g.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const ox = (r() - 0.5) * rx * 1.6;
      g.beginPath();
      g.moveTo(ox - rx * 0.25, -ry);
      g.bezierCurveTo(ox + rx * 0.4, -ry * 0.3, ox - rx * 0.4, ry * 0.3, ox + rx * 0.25, ry);
      g.strokeStyle = r() < 0.5 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.1)";
      g.lineWidth = 1 + r() * 1.2;
      g.stroke();
    }
  });
  colourSprite = c;
  return c;
}

/** height of a stitch: two rounded yarn loops (white = high) */
function stitchHeight() {
  if (heightSprite) return heightSprite;
  const c = canvas(SW, SH);
  const g = ctx2d(c);
  loops(g, (rx, ry) => {
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    const across = g.createLinearGradient(-rx, 0, rx, 0);
    across.addColorStop(0, "rgb(20,20,20)");
    across.addColorStop(0.18, "rgb(150,150,150)");
    across.addColorStop(0.5, "rgb(255,255,255)");
    across.addColorStop(0.82, "rgb(150,150,150)");
    across.addColorStop(1, "rgb(20,20,20)");
    g.fillStyle = across;
    g.fill();
    g.clip();
    // the ends dive under the neighbouring rows
    const along = g.createLinearGradient(0, -ry, 0, ry);
    along.addColorStop(0, "rgba(0,0,0,0.75)");
    along.addColorStop(0.3, "rgba(0,0,0,0)");
    along.addColorStop(0.72, "rgba(0,0,0,0)");
    along.addColorStop(1, "rgba(0,0,0,0.7)");
    g.fillStyle = along;
    g.fillRect(-rx, -ry, rx * 2, ry * 2);
  });
  heightSprite = c;
  return c;
}

const tints = new Map<string, HTMLCanvasElement>();
function tinted(sprite: HTMLCanvasElement, color: string, key: string) {
  const k = key + color;
  const hit = tints.get(k);
  if (hit) return hit;
  const c = canvas(SW, SH);
  const g = ctx2d(c);
  g.drawImage(sprite, 0, 0);
  g.globalCompositeOperation = "multiply";
  g.fillStyle = color;
  g.fillRect(0, 0, SW, SH);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(sprite, 0, 0);
  tints.set(k, c);
  return c;
}

/** a few close shades of one yarn */
export function yarn(hex: string, spread = 0.06) {
  return [1, 1 - spread, 1 + spread * 0.6, 1 - spread * 0.5].map((k) => shadeHex(hex, k));
}

const OVER = (SH - 64) / 64 / 2;

/** stamp one stitch into the colour map */
export function stampColour(g: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) {
  g.drawImage(tinted(stitchColour(), color, "c"), x, y - h * OVER, w, h * (1 + OVER * 2));
}

/** stamp one stitch into the height map; `peak` is the loop's top height as a gray (0-255) */
export function stampHeight(g: CanvasRenderingContext2D, peak: string, x: number, y: number, w: number, h: number) {
  g.drawImage(tinted(stitchHeight(), peak, "h"), x, y - h * OVER, w, h * (1 + OVER * 2));
}

/** neutral felt fibres around mid-gray, for `overlay` blending */
export function feltTexture(size = 256, seed = 7) {
  const c = canvas(size, size);
  const g = ctx2d(c);
  const r = rng(seed);
  g.fillStyle = "rgb(128,128,128)";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    const x = r() * size;
    const y = r() * size;
    const rad = 10 + r() * 40;
    const v = r() < 0.5 ? 0 : 255;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(${v},${v},${v},0.08)`);
    grd.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = grd;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) g.fillRect(x - rad + dx, y - rad + dy, rad * 2, rad * 2);
  }
  g.lineCap = "round";
  for (let i = 0; i < 3200; i++) {
    const x = r() * size;
    const y = r() * size;
    const a = r() * Math.PI * 2;
    const len = 2 + r() * 8;
    const v = r() < 0.5 ? 0 : 255;
    g.strokeStyle = `rgba(${v},${v},${v},${0.08 + r() * 0.16})`;
    g.lineWidth = 0.6 + r() * 0.7;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + 0.6) * len * 0.5, y + Math.sin(a + 0.6) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  return c;
}
