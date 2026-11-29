import { create } from "zustand";

type State = {
  entered: boolean;
  muted: boolean;
  /** increments on each gubby poke so the UI can react */
  pokes: number;
  enter: () => void;
  toggleMute: () => void;
  poke: () => number;
};

export const useStore = create<State>((set, get) => ({
  entered: false,
  muted: false,
  pokes: 0,
  enter: () => set({ entered: true }),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  poke: () => {
    const n = get().pokes + 1;
    set({ pokes: n });
    return n;
  },
}));

/** Shared pointer: client px + normalized (-1..1), updated from window events so overlays never block it. */
export const pointer = { cx: -1, cy: -1, x: 0, y: 0, active: false };

if (typeof window !== "undefined") {
  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.cx = e.clientX;
      pointer.cy = e.clientY;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      pointer.active = true;
    },
    { passive: true },
  );
  document.addEventListener("pointerleave", () => (pointer.active = false));
}
