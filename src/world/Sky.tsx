import { useEffect, useRef } from "react";
import { Painted } from "./Painted";
import { paintBackdrop } from "./paintSky";
import { paintButterflyBody, paintNotes, paintRainbow, paintStar, paintWingLilac, paintWingPink } from "./stickers";

// The painted world behind the globe: sky + meadow (one canvas, repainted on resize),
// a big cloud bank sitting on the horizon behind gubby, and a few stickers.
// The cloud bank is paintCloudBank, baked to an image (npm run bake:art): painting it took ~0.3s on launch.

/** two wings flap around a body, all drawn in gubby's style */
function Butterfly({ className, wing, delay = 0 }: { className: string; wing: () => HTMLCanvasElement; delay?: number }) {
  const flap = { animationDelay: `${delay}s` };
  return (
    <div className={`butterfly ${className}`} data-reveal="sticker" style={{ animationDelay: `${delay * 3}s` }}>
      <div className="bf-wing bf-left" style={flap}>
        <Painted paint={wing} className="block size-full" />
      </div>
      <div className="bf-wing bf-right" style={flap}>
        <Painted paint={wing} className="bf-flip block size-full" />
      </div>
      <Painted paint={paintButterflyBody} className="bf-body" />
    </div>
  );
}

export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);
  const probe = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const c = ref.current!;
    let timer = 0;
    let last = "";
    const paint = () => {
      const scale = Math.min(devicePixelRatio || 1, 1.5);
      const w = Math.round(innerWidth * scale);
      const h = Math.round(innerHeight * scale);
      const hz = Math.round(probe.current!.getBoundingClientRect().top * scale);
      const key = `${w}x${h}@${hz}`;
      if (key === last) return;
      last = key;
      paintBackdrop(c, w, h, hz);
    };
    paint();
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(paint, 180);
    };
    addEventListener("resize", onResize);
    return () => {
      removeEventListener("resize", onResize);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div className="sky pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      <canvas ref={ref} className="absolute inset-0 size-full" data-reveal="backdrop" />
      <div ref={probe} className="horizon-probe" />
      <div className="scene-anchor" data-reveal="cloud-bank">
        <div className="cloud-bank">
          <img src="/sky/cloud-bank.webp" width={1600} height={600} alt="" draggable={false} className="block h-auto w-full" />
        </div>
      </div>
      <div className="sticker-anchor">
        <div className="sticker sticker-rainbow" data-reveal="sticker">
          <Painted paint={paintRainbow} className="block h-auto w-full" />
        </div>
        <div className="sticker sticker-notes" data-reveal="sticker">
          <Painted paint={paintNotes} className="block h-auto w-full" />
        </div>
        <div className="sticker sticker-star" data-reveal="sticker">
          <Painted paint={paintStar} className="block h-auto w-full" />
        </div>
        <Butterfly className="bf-1" wing={paintWingPink} />
        <Butterfly className="bf-2" wing={paintWingLilac} delay={-1.7} />
        <Butterfly className="bf-3" wing={paintWingPink} delay={-0.9} />
      </div>
    </div>
  );
}
