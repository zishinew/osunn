/** small seeded PRNG so procedural art looks the same on every load */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rand = ReturnType<typeof rng>;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/**
 * `cpu`: draw on the CPU instead of the GPU (must be chosen on the canvas' first getContext). Worth it for
 * canvases that draw many small things through a blur filter (on the GPU every one of those draws becomes
 * its own blur pass, which stalls the whole screen) and for canvases that are read back (a GPU readback waits
 * for everything queued before it). Big one-off pictures are faster on the GPU, so that stays the default.
 */
export function ctx2d(c: HTMLCanvasElement, cpu = false) {
  return c.getContext("2d", { willReadFrequently: cpu })!;
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function shadeHex(hex: string, k: number) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v: number) => Math.round(clamp(v * k, 0, 255));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
