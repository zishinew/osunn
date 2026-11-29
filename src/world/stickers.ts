// The scenery stickers, drawn in gubby's own style (see art/ink.ts): a pastel rainbow on two clouds,
// a pair of music notes, a star, and butterflies. Each sprite is painted once and reused.
import { canvas, ctx2d } from "../art/rand";
import { arc, chaikin, drawInk, ellipse, INK, inkLine, inkUnit, star, TONE, type Part, type Pt, type Tone } from "../art/ink";

/** shown widths, in multiples of gubby's height (keep in step with index.css) */
export const SIZE = { rainbow: 0.86, notes: 0.46, star: 0.22, butterfly: 0.17 };

const once = <T>(f: () => T) => {
  let v: T | undefined;
  return () => (v ??= f());
};

function cloud(cx: number, cy: number, flip: number): Part[] {
  const puff = (x: number, y: number, rx: number, ry: number) => ellipse(cx + x * flip, cy + y, rx, ry);
  const base = { tone: TONE.cloud, hatch: 0.55, hatchAngle: -0.4 };
  return [
    { ...base, pts: puff(0, 22, 72, 22) },
    { ...base, pts: puff(-40, 6, 36, 30) },
    { ...base, pts: puff(42, 4, 34, 29) },
    { ...base, pts: puff(2, -16, 44, 40), sketch: 1 },
  ];
}

// ---- hanging clouds: card discs stacked into a cloud, each printed with a teal candy swirl, tied on with twine ----
// Laid out in canvas units (CLOUD_W wide) and painted at 2× so the soft bands stay crisp.
type SwirlDisc = [x: number, y: number, r: number, spin: number];

const CLOUD_W = 416, CLOUD_H = 244, CLOUD_SCALE = 2;
const TAU = Math.PI * 2;

/** cream face; outside the rim band it turns pale teal out to the cut edge */
const FACE: [number, string][] = [
  [0, "#fdfdee"], [0.9, "#fdfdee"], [0.915, "#7cc0ca"], [0.955, "#a6d8db"], [1, "#c6e8e7"],
];
/** the swirl's centre line runs from here (×r) at the hook out to the rim band */
const SWIRL_IN = 0.1, RIM = 0.855;
/** the swirl band, stroked in passes that share an outer edge: soft and pale on its inner side, a dark teal line outside */
const BAND_W = 0.13;
const BAND = Array.from({ length: 7 }, (_, k): [number, number, string] => {
  const t = k / 6;
  const width = BAND_W * (1 - 0.72 * t);
  const mix = (a: number, b: number) => Math.round(a + (b - a) * Math.pow(t, 1.25));
  return [width, (BAND_W - width) / 2, `rgb(${mix(214, 88)} ${mix(239, 168)} ${mix(235, 189)})`];
});

const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
};

function swirlDisc(g: CanvasRenderingContext2D, [x, y, r, spin]: SwirlDisc) {
  const depth = r * 0.12;
  // the card's thickness, showing under the face
  const side = g.createLinearGradient(0, y, 0, y + r + depth);
  side.addColorStop(0, "#86c6cf");
  side.addColorStop(1, "#bde3e3");
  disc(g, x, y + depth, r);
  g.fillStyle = side;
  g.fill();

  const face = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [t, colour] of FACE) face.addColorStop(t, colour);
  disc(g, x, y, r);
  g.fillStyle = face;
  g.fill();

  // the rim band, then an Archimedean swirl winding out anticlockwise from a hook at the centre into it
  const turns = 2.1, steps = 170;
  for (const [width, shift, colour] of BAND) {
    g.lineWidth = r * width;
    g.strokeStyle = colour;
    disc(g, x, y, r * (RIM + shift));
    g.stroke();
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = spin - t * turns * TAU;
      const rad = r * (SWIRL_IN + (RIM - SWIRL_IN) * t + shift);
      g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    g.stroke();
  }
}

/** a twine strand: dark twist, tan body, a pale highlight */
function twine(g: CanvasRenderingContext2D, pts: Pt[], width: number) {
  for (const [w, colour] of [[1, "#9c7548"], [0.68, "#d3b281"], [0.28, "#f1ddb4"]] as const) {
    g.beginPath();
    pts.forEach(([px, py], i) => (i ? g.lineTo(px - (1 - w) * 0.4, py - (1 - w) * 0.4) : g.moveTo(px - (1 - w) * 0.4, py - (1 - w) * 0.4)));
    g.lineWidth = width * w;
    g.strokeStyle = colour;
    g.stroke();
  }
}

/** a punched hole with the cord knotted through it; two frayed tails stick up beside the cord */
function tie(g: CanvasRenderingContext2D, top: Pt, hole: Pt, flip: number) {
  const [tx, ty] = top, [hx, hy] = hole;
  const at = (dx: number, dy: number): Pt => [tx + dx * flip, ty + dy];
  g.fillStyle = "#c9b48f";
  disc(g, hx, hy, 3);
  g.fill();
  g.fillStyle = "#4a3222";
  disc(g, hx, hy + 0.3, 2.1);
  g.fill();
  // the loop through the hole
  twine(g, [at(-1, 4), [hx - 1.6 * flip, hy - 1.5], [hx, hy]], 3.6);
  twine(g, [at(2, 5), [hx + 1.4 * flip, hy - 2], [hx + 0.4 * flip, hy]], 3.4);
  // tails, frayed at the tips
  for (const [mx, my, ex, ey] of [[-8, -4, -17, -10], [-5, -6, -11, -13]]) {
    twine(g, [at(-1, 3), at(mx, my), at(ex, ey)], 3.4);
    g.lineWidth = 0.9;
    g.strokeStyle = "#e2c899";
    for (const s of [-1, 0, 1]) {
      const [fx, fy] = at(ex - 2.4 + s * 1.2, ey - 1.6 - s * 1.2);
      g.beginPath();
      g.moveTo(...at(ex, ey));
      g.lineTo(fx, fy);
      g.stroke();
    }
  }
  // the cord's last stretch and the knot itself
  twine(g, [at(0, -2), at(0, 3)], 3.6);
  for (const [dx, dy, rx, ry, rot] of [[-1.5, 3, 4.2, 3, 0.6], [1.5, 5.5, 4, 2.8, 0.9], [-0.5, 4.5, 2.4, 1.7, 0.6]]) {
    const [kx, ky] = at(dx, dy);
    g.beginPath();
    g.ellipse(kx, ky, rx, ry, rot * flip, 0, TAU);
    g.fillStyle = rx > 3 ? "#b58e5e" : "#ecd5a8";
    g.fill();
    if (rx > 3) {
      g.beginPath();
      g.ellipse(kx - 0.5, ky - 0.6, rx * 0.72, ry * 0.6, rot * flip, 0, TAU);
      g.fillStyle = "#d8b987";
      g.fill();
    }
  }
}

// back to front; the hole is punched near the top of the first disc tied on (A)
const SWIRL_CLOUD: SwirlDisc[] = [
  [104, 152.5, 41.5, 2.4], // F, lower left, mostly hidden
  [49, 116, 45, 1.7], // C, far left
  [117.5, 67.5, 45.5, 0.9], // A, the one the twine goes through
  [242.5, 62.5, 46.5, 2.2], // B
  [309, 112.5, 42, 2.9], // E
  [175.5, 109.5, 44, 0.3], // D
  [239, 139.5, 37, 1.1], // G
  [170.5, 187.5, 45, 1.4], // H
  [277.5, 187.5, 45, 0.5], // I
  [364, 174.5, 44, 2.6], // J, far right
];
const TIE_TOP: Pt = [109, 14];
const TIE_HOLE: Pt = [114.5, 35.5];

function swirlCloud(flip: 1 | -1) {
  const c = canvas(CLOUD_W * CLOUD_SCALE, CLOUD_H * CLOUD_SCALE);
  const g = ctx2d(c);
  g.scale(CLOUD_SCALE, CLOUD_SCALE);
  g.lineCap = "round";
  g.lineJoin = "round";
  const fx = (x: number) => (flip === 1 ? x : CLOUD_W - x);
  const discs = SWIRL_CLOUD.map(([x, y, r, spin]): SwirlDisc => [fx(x), y, r, spin]);
  // a white cut edge around the whole shape
  g.fillStyle = "#f6fbfa";
  for (const [x, y, r] of discs) {
    disc(g, x, y, r + 1.6);
    g.fill();
    disc(g, x, y + r * 0.12, r + 1.6);
    g.fill();
  }
  for (const d of discs) swirlDisc(g, d);
  tie(g, [fx(TIE_TOP[0]), TIE_TOP[1]], [fx(TIE_HOLE[0]), TIE_HOLE[1]], flip);
  return c;
}

/** where the cord meets each sprite, as fractions of its width (index.css reads these as --tie-x / --tie-y) */
export const CLOUD_TIE = { left: TIE_TOP[0] / CLOUD_W, right: 1 - TIE_TOP[0] / CLOUD_W, y: TIE_TOP[1] / CLOUD_W };

export const paintHangingCloudWide = once(() => swirlCloud(1));
export const paintHangingCloudSmall = once(() => swirlCloud(-1));

/** a pastel rainbow whose ends sit on two little clouds */
export const paintRainbow = once(() => {
  const W = 640, H = 350;
  const c = canvas(W, H);
  const g = ctx2d(c);
  const u = inkUnit(W, SIZE.rainbow);
  const cx = W / 2, cy = H - 80;
  const R = 244, r0 = 128;
  // richer than the shared tones, and without the near-white highlight, so every band keeps its colour
  const bands: Tone[] = [
    { hi: "#fac6dd", base: "#f39cc2", shade: "#e0739f", hatch: "#c4527f" },
    { hi: "#fcd6b2", base: "#f8b77f", shade: "#e9945a", hatch: "#c97338" },
    { hi: "#fbefb0", base: "#f6df7a", shade: "#e7c04f", hatch: "#c79a30" },
    { hi: "#cdeec0", base: "#a9de96", shade: "#7cc26c", hatch: "#559f4c" },
    { hi: "#c6e5f8", base: "#9dd0f2", shade: "#6aaee2", hatch: "#4688c8" },
    { hi: "#dccbf6", base: "#c2a8ef", shade: "#9a7dd9", hatch: "#7a5abf" },
  ];
  const bw = (R - r0) / bands.length;
  const along = (x: number, y: number) => Math.atan2(y - cy, x - cx) + Math.PI / 2;
  drawInk(
    g,
    bands.map((tone, i) => {
      const ro = R - i * bw, ri = ro - bw;
      return {
        pts: [...arc(cx, cy + 6, ro, Math.PI, Math.PI * 2, 72), ...arc(cx, cy + 6, ri, Math.PI * 2, Math.PI, 72)],
        tone,
        edge: 0.22,
        hatch: 1,
        shine: 0.35,
        hatchAngle: along,
        sketch: i === 0 ? 2 : 0,
      };
    }),
    u,
    3,
  );
  const mid = (R + r0) / 2;
  drawInk(g, [...cloud(cx - mid, cy + 2, 1), ...cloud(cx + mid, cy + 2, -1)], u, 8);
  return c;
});

/** a pair of beamed eighth notes, in gubby's periwinkle */
export const paintNotes = once(() => {
  const W = 360, H = 380;
  const c = canvas(W, H);
  const g = ctx2d(c);
  const u = inkUnit(W, SIZE.notes);
  const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => chaikin([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 2);
  const base = { tone: TONE.periwinkle, hatchAngle: -0.6 };
  drawInk(
    g,
    [
      { ...base, pts: rect(128, 100, 152, 300) },
      { ...base, pts: rect(272, 66, 296, 268) },
      { ...base, pts: chaikin([[120, 96], [304, 56], [304, 116], [120, 156]], 2), sketch: 1 },
      { ...base, pts: ellipse(100, 306, 56, 40, -0.42), sketch: 1, shine: 1.2 },
      { ...base, pts: ellipse(244, 272, 56, 40, -0.42), sketch: 1, shine: 1.2 },
    ],
    u,
    21,
  );
  return c;
});

/** a chubby yellow star */
export const paintStar = once(() => {
  const W = 200, H = 200;
  const c = canvas(W, H);
  const g = ctx2d(c);
  drawInk(g, [{ pts: chaikin(star(100, 108, 78, 0.52, -Math.PI / 2 - 0.12), 2), tone: TONE.butter, sketch: 2, shine: 1.2 }], inkUnit(W, SIZE.star), 31);
  return c;
});

// butterflies: a 200×210 drawing split into a left wing (100×210, mirrored for the right) and a body (60×210)
const BF_W = 200;
const bfUnit = () => inkUnit(BF_W, SIZE.butterfly);
// squeeze the wing towards the body so its outline never touches the sprite's left edge
const wingFit = (pts: Pt[]) => pts.map(([x, y]) => [100 - (100 - x) * 0.84, y] as Pt);

function paintWing(tone: Tone, spot: Tone, seed: number) {
  const c = canvas(100, 210);
  const g = ctx2d(c);
  const upper = wingFit(chaikin([[100, 94], [80, 46], [46, 16], [14, 22], [6, 58], [20, 90], [58, 104], [100, 108]], 3));
  const lower = wingFit(chaikin([[100, 110], [66, 112], [34, 130], [26, 168], [46, 192], [76, 180], [96, 146], [100, 118]], 3));
  drawInk(
    g,
    [
      { pts: lower, tone, hatchAngle: -0.9 },
      { pts: upper, tone, edge: 0.5, sketch: 1, hatchAngle: -0.5 },
      { pts: wingFit(ellipse(44, 56, 14, 10, 0.5)), tone: spot, solo: true, edge: 0.35, hatch: 0.3 },
      { pts: wingFit(ellipse(58, 160, 9, 8)), tone: spot, solo: true, edge: 0.35, hatch: 0.3 },
    ],
    bfUnit(),
    seed,
    false,
  );
  return c;
}

export const paintWingPink = once(() => paintWing(TONE.pink, TONE.blush, 41));
export const paintWingLilac = once(() => paintWing(TONE.lilac, TONE.blush, 47));

export const paintButterflyBody = once(() => {
  const c = canvas(60, 210);
  const g = ctx2d(c);
  const u = bfUnit();
  for (const s of [-1, 1]) {
    const tip: Pt = [30 + s * 19, 30];
    inkLine(g, [[30 + s * 3, 72], [30 + s * 9, 52], tip], 2 * u);
    g.fillStyle = INK;
    g.beginPath();
    g.arc(tip[0], tip[1], 2.6 * u, 0, Math.PI * 2);
    g.fill();
  }
  drawInk(
    g,
    [
      { pts: ellipse(30, 128, 8, 46), tone: TONE.navy, hatch: 0.6 },
      { pts: ellipse(30, 76, 10, 9), tone: TONE.navy, hatch: 0.4 },
    ],
    u,
    53,
    false,
  );
  return c;
});
