import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import { clamp } from "../art/rand";
import { Painted } from "./Painted";
import { CLOUD_TIE, paintHangingCloudSmall, paintHangingCloudWide } from "./stickers";

const GRAVITY = 2350; // CSS pixels per second squared
const DAMPING = 1.48;
const MAX_SPEED = 1.9;

type Grab = {
  id: number;
  x: number;
  y: number;
  offset: number;
  last: number;
  speed: number;
  moved: boolean;
};

function HangingCloud({ side, paint, entered }: { side: "left" | "right"; paint: () => HTMLCanvasElement; entered: boolean }) {
  const arm = useRef<HTMLDivElement>(null);
  const hit = useRef<HTMLButtonElement>(null);
  const [reduced, setReduced] = useState(false);
  const wave = useRef({ angle: 0, speed: 0, min: 0, max: 0, length: 1, x: 0, y: 0, paused: false, grab: null as Grab | null });
  const inward = side === "left" ? -1 : 1;

  const draw = () => {
    const element = arm.current;
    if (element) element.style.transform = `rotate(${wave.current.angle}rad)`;
  };

  useEffect(() => {
    const element = arm.current!;
    const button = hit.current!;
    const mount = element.parentElement!;
    const host = mount.parentElement!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const live = wave.current;
    let frame = 0, last = 0, seconds = 0;

    const measure = () => {
      const bounds = host.getBoundingClientRect();
      const tie = -parseFloat(getComputedStyle(element).getPropertyValue("--tie-x")) / 100;
      const width = button.offsetWidth;
      const x = mount.offsetLeft;
      const length = Math.max(1, element.offsetHeight);
      const maxSwing = bounds.width <= 560 ? 0.245 : bounds.width <= 1024 ? 0.23 : 0.35;
      const angularRoom = (room: number) => Math.min(maxSwing, Math.asin(clamp((room - 4) / length, 0, 1)));
      live.x = bounds.left + x;
      live.y = bounds.top;
      live.length = length;
      live.min = -angularRoom(bounds.width - x - width * (1 - tie - 0.035));
      live.max = angularRoom(x - width * (tie - 0.035));
      live.angle = clamp(live.angle, live.min, live.max);
      draw();
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.064, (now - last) / 1000) : 0;
      last = now;
      if (!live.grab && dt > 0) {
        seconds += dt;
        const breeze = 0.145 * Math.sin(seconds * 1.17 + inward * 1.38) + 0.059 * Math.sin(seconds * 2.02 + inward);
        const pull = -GRAVITY / live.length * Math.sin(live.angle);
        live.speed += (pull + breeze - DAMPING * live.speed) * dt;
        const next = live.angle + live.speed * dt;
        live.angle = clamp(next, live.min, live.max);
        if (next !== live.angle) live.speed *= -0.23;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      live.paused = !entered || media.matches || document.hidden;
      setReduced(media.matches);
      if (live.paused) {
        const grab = live.grab;
        live.grab = null;
        if (grab && button.hasPointerCapture(grab.id)) button.releasePointerCapture(grab.id);
        live.speed = 0;
        if (media.matches) live.angle = 0;
        element.removeAttribute("data-grabbed");
        draw();
      } else {
        frame = requestAnimationFrame(tick);
      }
    };

    const observer = new ResizeObserver(measure);
    observer.observe(host);
    observer.observe(mount);
    measure();
    sync();
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [entered, inward]);

  const pointerAngle = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const { x, y } = wave.current;
    return Math.atan2(x - e.clientX, Math.max(40, e.clientY - y));
  };

  const nudge = () => {
    const live = wave.current;
    if (!live.paused) live.speed = clamp(live.speed + inward * 0.9, -MAX_SPEED, MAX_SPEED);
  };

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const live = wave.current;
    if (live.paused || live.grab || !e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    live.speed = 0;
    live.grab = { id: e.pointerId, x: e.clientX, y: e.clientY, offset: live.angle - pointerAngle(e), last: e.timeStamp, speed: 0, moved: false };
    arm.current?.setAttribute("data-grabbed", "");
  };

  const onMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const live = wave.current;
    const grab = live.grab;
    if (!grab || grab.id !== e.pointerId) return;
    grab.moved ||= Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 4;
    if (!grab.moved) return;
    const next = clamp(pointerAngle(e) + grab.offset, live.min, live.max);
    const dt = Math.max(0.008, (e.timeStamp - grab.last) / 1000);
    grab.speed = grab.speed * 0.58 + ((next - live.angle) / dt) * 0.42;
    grab.last = e.timeStamp;
    live.angle = next;
    draw();
  };

  const finish = (e: ReactPointerEvent<HTMLButtonElement>, cancelled = false) => {
    const live = wave.current;
    const grab = live.grab;
    if (!grab || grab.id !== e.pointerId) return;
    live.grab = null;
    arm.current?.removeAttribute("data-grabbed");
    if (cancelled) return;
    if (!grab.moved) nudge();
    else if (e.timeStamp - grab.last < 120) live.speed = clamp(grab.speed, -MAX_SPEED, MAX_SPEED);
  };

  return (
    <div
      className={`hanging-cloud-mount hanging-cloud--${side}`}
      data-reveal="pendant"
      style={{ "--tie-x": `${-CLOUD_TIE[side] * 100}%`, "--tie-y": CLOUD_TIE.y } as React.CSSProperties}
    >
      <div ref={arm} className="hanging-cloud">
        <span className="hanging-cloud-cord" aria-hidden />
        <button
          ref={hit}
          type="button"
          className="hanging-cloud-hit"
          aria-label={`Swing the ${side} cloud`}
          disabled={reduced || !entered}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={finish}
          onPointerCancel={(event) => finish(event, true)}
          onLostPointerCapture={(event) => finish(event, true)}
          onClick={(event) => { if (event.detail === 0) nudge(); }}
        >
          <Painted paint={paint} className="hanging-cloud-art" />
        </button>
      </div>
    </div>
  );
}

export function HangingClouds({ entered }: { entered: boolean }) {
  return (
    <div className="hanging-clouds">
      <HangingCloud side="left" paint={paintHangingCloudWide} entered={entered} />
      <HangingCloud side="right" paint={paintHangingCloudSmall} entered={entered} />
    </div>
  );
}
