// The globe's baked maps (made by scripts/bake-globe.mjs from globeTexture.ts), as WebP files in public/globe/.
// Kept apart from the painter so the page doesn't download the painting code it normally never runs.

export type GlobeTexture = { w: number; h: number; albedo: TexImageSource; height: TexImageSource };

// downloads are shared, so prefetching early and loading later fetch each file once
const downloads = new Map<string, Promise<Blob>>();
function download(name: string, W: number) {
  const url = `${import.meta.env.BASE_URL}globe/${name}-${W}.webp`;
  let blob = downloads.get(url);
  if (!blob) {
    blob = fetch(url).then((res) => (res.ok ? res.blob() : Promise.reject(new Error(`${url}: HTTP ${res.status}`))));
    blob.catch(() => downloads.delete(url));
    downloads.set(url, blob);
  }
  return blob;
}

/** start downloading the baked maps now (the scene waits for them) */
export function prefetchBakedGlobe(W: 4096 | 2048) {
  for (const name of ["albedo", "height"]) download(name, W).catch(() => {});
}

/** the baked maps (scripts/bake-globe.mjs), fetched and decoded off the main thread */
export async function loadBakedGlobe(W: 4096 | 2048): Promise<GlobeTexture> {
  const load = async (name: string) =>
    createImageBitmap(await download(name, W), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const [albedo, height] = await Promise.all([load("albedo"), load("height")]);
  return { w: W, h: W / 2, albedo, height };
}
