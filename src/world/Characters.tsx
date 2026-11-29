import { type CSSProperties, type RefObject, useEffect, useRef } from "react";
import { characterRigs, type CharacterId } from "./characterPoses";
import { CharacterRigGL } from "./characterRigGL";
import { paintMeadowLayers } from "./paintMeadowLayers";

// Official LittleBigPlanet 3 character artwork archived by Imagisphere.
// Within the meadow, paint from farthest to nearest.
const characters = [
  { id: "toggle", name: "Little Toggle", width: 480, height: 320 },
  { id: "sackboy", name: "Sackboy", width: 345, height: 480 },
  { id: "oddsock", name: "OddSock", width: 436, height: 477 },
  { id: "swoop", name: "Swoop", width: 257, height: 191 },
] as const;
type Surface = "globe" | "meadow";
const casts = {
  globe: characters.filter(({ id }) => id === "swoop"),
  meadow: characters.filter(({ id }) => id !== "swoop"),
};
const meadowPlots = [
  { id: "toggle", seed: 127, shrub: { spread: -0.19, height: 0.34 } },
  { id: "sackboy", seed: 93, shrub: { spread: 0.24, height: 0.43 } },
  { id: "oddsock", seed: 60, shrub: { spread: -0.24, height: 0.46 } },
] as const;
const spriteUrl = (id: CharacterId) => `${import.meta.env.BASE_URL}lbp/${id}.png`;
const FRAME_INTERVAL = 1000 / 30;
type ShadowRef = RefObject<HTMLDivElement | null>;

export function WorldCharacters({ animate, surface, swoopShadow }: { animate: boolean; surface: Surface; swoopShadow?: ShadowRef }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rearMeadowRef = useRef<HTMLCanvasElement>(null);
  const frontMeadowRef = useRef<HTMLCanvasElement>(null);
  const horizonRef = useRef<HTMLDivElement>(null);
  const cast = casts[surface];

  useEffect(() => {
    if (surface !== "meadow") return;
    const host = hostRef.current!;
    const rear = rearMeadowRef.current!;
    const front = frontMeadowRef.current!;
    const horizon = horizonRef.current!;
    const subjects = meadowPlots.map(({ id, ...plot }) => ({
      ...plot,
      image: host.querySelector<HTMLImageElement>(`img.world-character--${id}`)!,
    }));
    let sizeKey = "";
    let timer = 0;

    const paint = () => {
      const origin = host.getBoundingClientRect();
      const scale = Math.min(devicePixelRatio || 1, 1.5);
      const width = Math.round(origin.width * scale), height = Math.round(origin.height * scale);
      const hz = Math.round((horizon.getBoundingClientRect().top - origin.top) * scale);
      const key = `${width}x${height}@${hz}`;
      if (key === sizeKey || !width || !height) return;
      sizeKey = key;
      const plots = subjects.map(({ image, ...plot }) => {
        const bounds = image.getBoundingClientRect();
        return {
          ...plot,
          x: (bounds.left + bounds.width / 2 - origin.left) * scale,
          ground: (bounds.bottom - origin.top) * scale,
          size: bounds.width * scale,
        };
      });
      paintMeadowLayers(rear, front, width, height, hz, plots);
    };

    const resize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(paint, 180);
    };
    paint();
    addEventListener("resize", resize);
    return () => {
      removeEventListener("resize", resize);
      clearTimeout(timer);
    };
  }, [surface]);

  useEffect(() => {
    if (!animate) return;
    const host = hostRef.current!;
    const canvas = canvasRef.current!;
    const images = Array.from(host.querySelectorAll<HTMLImageElement>(".world-character"));
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: CharacterRigGL | undefined;
    let frame = 0, last = 0, elapsed = 0;
    let ready = false, stopped = false, attempted = false;

    const showStill = () => {
      host.removeAttribute("data-rigged");
      canvas.hidden = true;
      swoopShadow?.current?.style.removeProperty("transform");
      swoopShadow?.current?.style.removeProperty("opacity");
    };

    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };

    const resize = () => renderer?.resize(canvas, host);

    const tick = (now: number) => {
      if (!last || now - last >= FRAME_INTERVAL - 2) {
        if (last) elapsed += Math.min(0.1, (now - last) / 1000);
        last = now;
        renderer?.draw(elapsed, swoopShadow?.current ?? null);
      }
      frame = requestAnimationFrame(tick);
    };

    const syncMotion = () => {
      pause();
      if (reduced.matches) showStill();
      if (stopped || reduced.matches || document.hidden || !ready) return;
      if (!attempted) {
        attempted = true;
        try {
          const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
          if (gl && !gl.isContextLost()) {
            renderer = new CharacterRigGL(gl, images.map((image, i) => ({ image, rig: characterRigs[cast[i].id] })));
            resize();
          }
        } catch {
          renderer?.dispose();
          renderer = undefined;
          showStill();
        }
      }
      if (!renderer) return;
      renderer.draw(elapsed, swoopShadow?.current ?? null);
      host.setAttribute("data-rigged", "");
      canvas.hidden = false;
      frame = requestAnimationFrame(tick);
    };

    const loseContext = (event: Event) => {
      event.preventDefault();
      pause();
      renderer = undefined;
      showStill();
    };
    const restoreContext = () => {
      attempted = false;
      syncMotion();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    reduced.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
    canvas.addEventListener("webglcontextlost", loseContext);
    canvas.addEventListener("webglcontextrestored", restoreContext);
    Promise.all(images.map((image) => image.decode())).then(() => {
      ready = true;
      syncMotion();
    }, () => {
      if (!stopped) showStill();
    });

    return () => {
      stopped = true;
      pause();
      observer.disconnect();
      reduced.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncMotion);
      canvas.removeEventListener("webglcontextlost", loseContext);
      canvas.removeEventListener("webglcontextrestored", restoreContext);
      renderer?.dispose();
      showStill();
    };
  }, [animate, cast, swoopShadow]);

  return (
    <div ref={hostRef} className={`world-cast world-cast--${surface}`} data-reveal={surface === "meadow" ? "meadow" : "swoop"}>
      {surface === "meadow" && (
        <>
          <div ref={horizonRef} className="horizon-probe" aria-hidden />
          <canvas ref={rearMeadowRef} className="meadow-foliage meadow-foliage--rear" aria-hidden />
        </>
      )}
      {cast.map(({ id, name, width, height }) => (
        <img
          key={id}
          className={`world-character world-character--${id}`}
          src={spriteUrl(id)}
          alt={name}
          width={width}
          height={height}
          draggable={false}
        />
      ))}
      <canvas ref={canvasRef} className="world-character-rigs" hidden aria-hidden />
      {surface === "meadow" && <canvas ref={frontMeadowRef} className="meadow-foliage meadow-foliage--front" aria-hidden />}
    </div>
  );
}

export function CharacterShadows({ surface, swoopShadow }: { surface: Surface; swoopShadow?: ShadowRef }) {
  return casts[surface].map(({ id }) => (
    <div
      key={id}
      ref={id === "swoop" ? swoopShadow : undefined}
      className={`character-shadow character-shadow--${surface} world-character--${id}`}
      style={{ "--character-silhouette": `url("${spriteUrl(id)}")` } as CSSProperties}
      aria-hidden
    >
      <span className="character-shadow-projection" />
    </div>
  ));
}
