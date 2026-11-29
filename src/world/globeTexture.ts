// The knitted earth, LBP-style: steel-blue knit ocean with felt continents appliquéd on top.
// Produces an equirectangular colour map + a matching height map (for lighting the relief).
// The site loads a baked copy from public/globe/ (painting it live froze the page on launch):
// after changing anything here, run `npm run bake:globe`.
import { feltTexture, stampColour, stampHeight, yarn } from "../art/knit";
import { canvas, ctx2d, rng } from "../art/rand";
import { LAND, SEAS, antarctica, biome, type Biome } from "./continents";

const OCEAN = yarn("#3a8cc8", 0.05);
const OCEAN_GAP = "#123a66";
const OCEAN_PEAK = "#8a8a8a"; // knit loops top out around 0.54 height
const LAND_H = 178; // felt sits proud of the knit
const FELT: Record<Biome, string> = {
  ice: "#f0f4ec",
  tundra: "#a2c45a",
  taiga: "#3c8e2a",
  forest: "#3fa22a",
  green: "#62b830",
  dry: "#bcc434",
  desert: "#e8c55e",
};

type Pt = [number, number];

function smoothRing(path: Path2D, pts: Pt[]) {
  const n = pts.length;
  const p = (i: number) => pts[(i + n) % n];
  path.moveTo(p(0)[0], p(0)[1]);
  for (let i = 0; i < n; i++) {
    const p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
    path.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6,
      p2[0], p2[1],
    );
  }
  path.closePath();
}

function innerShadow(g: CanvasRenderingContext2D, path: Path2D, blur: number, color: string) {
  const BIG = 1e5;
  const inv = new Path2D();
  inv.rect(-BIG, -BIG, BIG * 2, BIG * 2);
  inv.addPath(path);
  g.save();
  g.clip(path);
  g.shadowColor = color;
  g.shadowBlur = blur;
  g.shadowOffsetX = 4 * BIG;
  g.translate(-4 * BIG, 0);
  g.fillStyle = "#000";
  g.fill(inv, "evenodd");
  g.restore();
}

/** the ring pulled inward by `d` px along its normals (for the stitched seam just inside the coast) */
function insetRing(pts: Pt[], d: number): Pt[] | null {
  const n = pts.length;
  const area = (q: Pt[]) => q.reduce((a, p, i) => a + p[0] * q[(i + 1) % n][1] - q[(i + 1) % n][0] * p[1], 0) / 2;
  const A = Math.abs(area(pts));
  if (A < d * d * 60) return null; // too small for a seam
  const shift = (sgn: number) =>
    pts.map((p, i): Pt => {
      const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      const tx = b[0] - a[0], ty = b[1] - a[1];
      const len = Math.hypot(tx, ty) || 1;
      return [p[0] + (sgn * ty * d) / len, p[1] - (sgn * tx * d) / len];
    });
  const a = shift(1), b = shift(-1);
  return Math.abs(area(a)) < Math.abs(area(b)) ? a : b;
}

export type GlobeTexture = { w: number; h: number; albedo: TexImageSource; height: TexImageSource };

/** the baked maps (scripts/bake-globe.mjs), fetched and decoded off the main thread */
export async function loadBakedGlobe(W: 4096 | 2048): Promise<GlobeTexture> {
  const load = async (name: string) => {
    const res = await fetch(`${import.meta.env.BASE_URL}globe/${name}-${W}.webp`);
    if (!res.ok) throw new Error(`globe ${name}-${W}: HTTP ${res.status}`);
    return createImageBitmap(await res.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  };
  const [albedo, height] = await Promise.all([load("albedo"), load("height")]);
  return { w: W, h: W / 2, albedo, height };
}

export function buildGlobeTexture(W = 4096): GlobeTexture {
  const H = W / 2;
  const k = W / 2048;
  const tx = (lon: number) => ((lon + 180) / 360) * W;
  const ty = (lat: number) => ((90 - lat) / 180) * H;
  const toTex = (ring: [number, number][]): Pt[] => ring.map(([lon, lat]) => [tx(lon), ty(lat)]);

  const albedo = canvas(W, H);
  const height = canvas(W, H);
  const A = ctx2d(albedo);
  const Hc = ctx2d(height);
  const r = rng(42);

  const land = new Path2D();
  for (const ring of [...LAND, antarctica()]) smoothRing(land, toTex(ring));
  const seas = new Path2D();
  for (const ring of SEAS) smoothRing(seas, toTex(ring));
  const seam = new Path2D();
  for (const ring of LAND) {
    const inset = insetRing(toTex(ring), 7 * k);
    if (inset) smoothRing(seam, inset);
  }

  // the stitch layout is shared by both maps so loops line up exactly
  const ROWS = 96; // chunky stitches, same count at any texture size
  const rowH = H / ROWS;
  const stitches: { x: number; y: number; w: number; c: string }[] = [];
  for (let row = 0; row < ROWS; row++) {
    const lat = 90 - ((row + 0.5) * 180) / ROWS;
    const cols = Math.max(6, Math.round(ROWS * 1.9 * Math.cos((lat * Math.PI) / 180)));
    const colW = W / cols;
    for (let c = 0; c < cols; c++) {
      stitches.push({ x: c * colW, y: row * rowH, w: colW, c: OCEAN[(r() * OCEAN.length) | 0] });
    }
  }
  const knit = (clip?: Path2D) => {
    for (const [g, isH] of [[A, false], [Hc, true]] as const) {
      g.save();
      if (clip) g.clip(clip);
      g.fillStyle = isH ? "#000" : OCEAN_GAP;
      g.fillRect(0, 0, W, H);
      for (const s of stitches) {
        for (const dx of s.x + s.w * 1.1 > W ? [0, -W] : s.x < s.w * 0.1 ? [0, W] : [0]) {
          if (isH) stampHeight(g, OCEAN_PEAK, s.x + dx, s.y, s.w, rowH);
          else stampColour(g, s.c, s.x + dx, s.y, s.w, rowH);
        }
      }
      g.restore();
    }
  };

  // 1. knit ocean everywhere
  knit();

  // 2. soft contact shadow where the felt sits on the knit
  A.save();
  A.strokeStyle = "rgba(6,22,36,0.4)";
  A.lineWidth = 10 * k;
  A.lineJoin = "round";
  A.shadowColor = "rgba(6,22,36,0.55)";
  A.shadowBlur = 14 * k;
  A.stroke(land);
  A.restore();

  // 3. felt continents: patchy colour by biome, fibres, darker cut edge
  const felt = feltTexture(256, 9);
  A.save();
  A.clip(land);
  A.fillStyle = FELT.green;
  A.fillRect(0, 0, W, H);
  // cheap land lookup for placing colour patches
  const MW = 720, MH = 360;
  const mc = canvas(MW, MH);
  const mg = ctx2d(mc);
  mg.scale(MW / W, MH / H);
  mg.fill(land);
  const mask = mg.getImageData(0, 0, MW, MH).data;
  const onLand = (x: number, y: number) => mask[(((y / H) * MH) | 0) * MW * 4 + (((x / W) * MW) | 0) * 4 + 3] > 0;
  for (let i = 0; i < 2600 * k; i++) {
    const lon = r() * 360 - 180;
    const lat = Math.asin(r() * 2 - 1) * (180 / Math.PI);
    const x = tx(lon), y = ty(lat);
    if (!onLand(x, y)) continue;
    const noise = Math.sin(lon * 0.09 + lat * 0.05) * Math.cos(lat * 0.12 - lon * 0.04) * 0.5 + (r() - 0.5) * 0.5;
    const col = FELT[biome(lon, lat, noise)];
    const rad = (14 + r() * 40) * k;
    const sx = 1 / Math.max(0.25, Math.cos((lat * Math.PI) / 180));
    A.save();
    A.translate(x, y);
    A.scale(sx, 1);
    const grd = A.createRadialGradient(0, 0, 0, 0, 0, rad);
    grd.addColorStop(0, col);
    grd.addColorStop(0.55, col);
    grd.addColorStop(1, col + "00");
    A.globalAlpha = 0.55 + r() * 0.4;
    A.fillStyle = grd;
    A.fillRect(-rad, -rad, rad * 2, rad * 2);
    A.restore();
  }
  A.globalAlpha = 0.6;
  A.globalCompositeOperation = "overlay";
  A.fillStyle = A.createPattern(felt, "repeat")!;
  A.fillRect(0, 0, W, H);
  A.restore();
  innerShadow(A, land, 7 * k, "rgba(30,60,15,0.5)");

  // running stitch just inside the coast, like the felt was sewn on
  const stitch = (g: CanvasRenderingContext2D, color: string, width: number, dx = 0, dy = 0) => {
    g.save();
    g.clip(land);
    g.translate(dx, dy);
    g.setLineDash([6 * k, 5 * k]);
    g.lineCap = "round";
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke(seam);
    g.restore();
  };
  stitch(A, "rgba(30,55,15,0.35)", 2.6 * k, 0.6 * k, 0.9 * k);
  stitch(A, "rgba(252,246,222,0.9)", 2.1 * k);

  // height: a raised felt plateau with a soft bevel and fibre bumps
  Hc.save();
  Hc.fillStyle = `rgb(${LAND_H},${LAND_H},${LAND_H})`;
  Hc.fill(land);
  Hc.clip(land);
  Hc.globalAlpha = 0.5;
  Hc.globalCompositeOperation = "overlay";
  Hc.fillStyle = Hc.createPattern(felt, "repeat")!;
  Hc.fillRect(0, 0, W, H);
  Hc.restore();
  innerShadow(Hc, land, 6 * k, "rgba(0,0,0,0.5)");
  stitch(Hc, "rgb(150,150,150)", 3.4 * k);
  stitch(Hc, "rgb(225,225,225)", 1.8 * k);

  // 4. inland seas back to knit
  knit(seas);

  return { w: W, h: H, albedo, height };
}
