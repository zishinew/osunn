import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { beatNow, level, musicOn, sfxBoing } from "../audio/engine";
import { site } from "../content";
import { useStore } from "../store";

import { CharacterShadows, WorldCharacters } from "./Characters";
import { GlobeGL } from "./globeGL";
import { loadBakedGlobe, prefetchBakedGlobe, type GlobeTexture } from "./globeAssets";

const BASE_SPIN = 1 / 80; // turns per second
/** where gubby's visible feet touch down, in gubby.png pixels (342×394): front-left, front-right, back */
const FEET: [number, number][] = [
  [104, 360],
  [178, 389],
  [268, 333],
];
const START_ROT = 0.08; // Atlantic + Africa/Europe face us first

/** ms after the first frame before the globe's WebGL setup starts (the gate label's fade-in takes ~450) */
const GL_START_DELAY = 450;

// as soon as the script runs: the scene can't show before the globe has arrived
if (typeof window !== "undefined") prefetchBakedGlobe(2048);

/** the baked 2048 globe; if those files can't be loaded, paint it here instead (slow, but it still works) */
const loadTexture = (): Promise<GlobeTexture> =>
  loadBakedGlobe(2048).catch((error) => {
    console.warn("baked globe unavailable, painting it live", error);
    return import("./globeTexture").then(({ buildGlobeTexture }) => buildGlobeTexture(2048));
  });

export function Stage({ onPrepared }: { onPrepared: () => void }) {
  const globeRef = useRef<HTMLCanvasElement>(null);
  const gubbyRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const swoopShadowRef = useRef<HTMLDivElement>(null);
  const entered = useStore((s) => s.entered);
  const [ready, setReady] = useState(false);
  const [speech, setSpeech] = useState<{ id: number; text: string } | null>(null);

  const live = useRef({
    gl: null as GlobeGL | null,
    rot: START_ROT,
    vel: BASE_SPIN,
    drag: null as null | { x: number; t: number; v: number },
    hop: { y: 0, vy: 0, squash: 0, spin: 0 },
    D: 0,
  });

  // renderer + texture (the baked knit, at 4096 or 2048 depending on how big the globe shows)
  useEffect(() => {
    const canvas = globeRef.current!;
    let cancelled = false;
    const ro = new ResizeObserver(() => {
      live.current.D = canvas.clientWidth;
      live.current.gl?.resize(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    });
    ro.observe(canvas);
    live.current.D = canvas.clientWidth;

    const start = () => {
      if (cancelled) return;
      let gl: GlobeGL;
      try {
        gl = new GlobeGL(canvas); // throws without WebGL2
      } catch {
        onPrepared();
        return;
      }
      const px = canvas.clientWidth * Math.min(devicePixelRatio, 2);
      const sharp = px > 900 && gl.maxTexture >= 4096;
      // the 2048 texture (1.5 MB, already downloading) gets the scene up; on big screens the 4096 one
      // (3.9 MB) follows and swaps in, usually before the visitor has clicked in
      Promise.all([loadTexture(), gl.compiled]).then(([tex]) => {
        if (cancelled) return;
        gl.setTexture(tex);
        live.current.gl = gl;
        if (import.meta.env.DEV) (window as unknown as { __globe: GlobeGL }).__globe = gl;
        gl.resize(canvas.clientWidth * Math.min(devicePixelRatio, 2));
        gl.draw(live.current.rot);
        setReady(true);
        onPrepared();
        if (sharp) {
          loadBakedGlobe(4096).then((hi) => {
            if (cancelled) return;
            gl.setTexture(hi);
            gl.draw(live.current.rot);
          }, () => {}); // stays at 2048
        }
      }).catch(() => {
        if (!cancelled) onPrepared();
      });
    };
    // Setting up WebGL stalls drawing for up to a second on a first visit, so let "click to enter" paint and
    // finish fading in first; the globe texture keeps downloading meanwhile.
    let timer = 0;
    const frame = requestAnimationFrame(() => (timer = window.setTimeout(start, GL_START_DELAY)));
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      ro.disconnect();
    };
  }, [onPrepared]);

  // spin up when the visitor enters
  useEffect(() => {
    if (!entered) return;
    const id = setTimeout(() => (live.current.vel = 0.45), 300);
    return () => clearTimeout(id);
  }, [entered]);

  // one loop: globe spin with inertia + gubby's bounce
  useEffect(() => {
    if (!entered) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const L = live.current;
      if (!L.drag) {
        const target = BASE_SPIN;
        L.vel += (target - L.vel) * (1 - Math.exp(-dt * 1.2));
        L.rot += L.vel * dt;
      }
      const el = gubbyRef.current;
      if (el) {
        const h = L.hop;
        const unit = L.D / 600; // px per "design unit", so the hop scales with the globe
        if (h.y < 0 || h.vy < 0) {
          h.vy += 2600 * dt;
          h.y += h.vy * dt;
          if (h.y >= 0) {
            h.y = 0;
            h.squash = Math.min(1, h.vy / 900);
            h.vy = 0;
          }
        }
        h.squash *= Math.exp(-dt * 9);
        h.spin *= Math.exp(-dt * 6);
        // idle groove locked to the beat (156 BPM): a squash on every beat, harder on every other one
        // for the half-time bounce, and a side-to-side sway that takes two beats
        const b = beatNow();
        const beat = Math.floor(b);
        const phase = b - beat;
        const accent = (beat & 1) === 0 ? 1 : 0.6;
        const amp = musicOn() ? 0.034 + level() * 0.028 : 0.016;
        const bop = Math.pow(1 - phase, 3) * amp * accent;
        const waddle = Math.sin(b * Math.PI) * 0.9;
        const sy = 1 - bop - h.squash * 0.18 + (h.y < 0 ? 0.06 : 0);
        const sx = 1 + bop * 0.8 + h.squash * 0.14 - (h.y < 0 ? 0.04 : 0);
        el.style.transform = `translate3d(-54%, ${(h.y * unit).toFixed(2)}px, 0) rotate(${(waddle + h.spin).toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
        // his shadow is painted by the globe shader, so it lies on the knit; it shrinks and fades mid-hop
        const box = shadowRef.current;
        const cv = globeRef.current;
        if (box && cv && L.gl) {
          const fr = box.getBoundingClientRect();
          const c = cv.getBoundingClientRect();
          const lift = Math.min(1, -h.y / 220);
          const sc = 1 - lift * 0.35;
          const at = (fx: number, fy: number, rx: number, ry: number): [number, number, number, number] => [
            fr.left - c.left + fx * fr.width,
            fr.top - c.top + fy * fr.height,
            rx * fr.width * sc,
            ry * fr.height * sc,
          ];
          L.gl.setShadow(
            // the body's shadow falls down-right (light is top-left) and spans all three feet
            [at(0.63, 0.955, 0.48, 0.115), ...FEET.map(([x, y]) => at(x / 342 + 0.02, y / 394 + 0.008, 0.11, 0.042))],
            c.width,
            (18 * Math.PI) / 180,
            1 - lift * 0.75,
          );
        }
      }
      L.gl?.draw(L.rot);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [entered]);

  const poke = () => {
    const n = useStore.getState().poke();
    const h = live.current.hop;
    h.vy = -(n % 4 === 0 ? 780 : 560);
    h.y = Math.min(h.y, -0.01);
    h.spin = (n % 2 ? -1 : 1) * 8;
    sfxBoing(n % 4 === 0);
    setSpeech({ id: performance.now(), text: site.gubbySays[(n - 1) % site.gubbySays.length] });
  };

  useEffect(() => {
    if (!speech) return;
    const id = setTimeout(() => setSpeech((s) => (s?.id === speech.id ? null : s)), 1500);
    return () => clearTimeout(id);
  }, [speech]);

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const r = rect.width / 2;
    if (Math.hypot(e.clientX - rect.left - r, e.clientY - rect.top - r) > r) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    live.current.drag = { x: e.clientX, t: performance.now(), v: 0 };
  };
  const onMove = (e: React.PointerEvent) => {
    const L = live.current;
    if (!L.drag) return;
    const now = performance.now();
    const turns = (e.clientX - L.drag.x) / (Math.PI * L.D);
    L.rot += turns;
    const dt = Math.max(1, now - L.drag.t) / 1000;
    L.drag.v = L.drag.v * 0.6 + (turns / dt) * 0.4;
    L.drag.x = e.clientX;
    L.drag.t = now;
  };
  const onUp = () => {
    const L = live.current;
    if (!L.drag) return;
    L.vel = Math.max(-1.5, Math.min(1.5, L.drag.v));
    L.drag = null;
  };

  return (
    <div className="stage pointer-events-none fixed inset-0">
      <div className="absolute inset-0" data-reveal="meadow">
        <CharacterShadows surface="meadow" />
      </div>
      <WorldCharacters animate={entered} surface="meadow" />
      <div className="globe" data-reveal="globe">
        <div className={`globe-placeholder ${ready ? "opacity-0" : ""}`} />
        <canvas
          ref={globeRef}
          className="pointer-events-auto absolute inset-0 size-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="img"
          aria-label="a knitted globe, slowly turning"
        />
        <div className="contact-clip" aria-hidden>
          <div className="absolute inset-0" data-reveal="swoop-shadow">
            <CharacterShadows surface="globe" swoopShadow={swoopShadowRef} />
          </div>
          {/* an invisible box matching gubby's art (minus the hop), used to place his shadow */}
          {entered && <div ref={shadowRef} className="footprint" />}
        </div>
      </div>

      <WorldCharacters animate={entered} surface="globe" swoopShadow={swoopShadowRef} />

      {entered && (
      <motion.div
        className="gubby-wrap"
        initial={{ opacity: 0, y: -60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ y: { type: "spring", stiffness: 260, damping: 17, delay: 0.46 }, opacity: { duration: 0.25, delay: 0.46 } }}
      >
        <div ref={gubbyRef} className="gubby">
          <button type="button" className="pointer-events-auto block size-full cursor-pointer" onClick={poke} aria-label="poke gubby">
            <img src="/gubby.webp" alt="" draggable={false} className="block size-full" />
          </button>
        </div>

        <AnimatePresence>
          {speech && (
            <motion.div
              key={speech.id}
              className="speech"
              initial={{ opacity: 0, scale: 0.6, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
              transition={{ type: "spring", stiffness: 520, damping: 22 }}
            >
              {speech.text}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      )}
    </div>
  );
}
