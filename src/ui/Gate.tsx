import { useEffect, useState } from "react";
import { startAudio } from "../audio/engine";
import { useStore } from "../store";

/** how long the entry screen's exit takes (index.html: the gate's fade, after its delay) */
const LEAVE_MS = 760;

const gateElement = () => document.getElementById("gate");

/**
 * Drives the entry screen, which index.html paints before any script arrives (look there for its markup and
 * styles). It shows loading dots until the scene is ready, then "click to enter". A click while it's still
 * loading (even before this script ran) is kept, and enters as soon as the scene is ready.
 */
export function Gate({ ready }: { ready: boolean }) {
  const entered = useStore((s) => s.entered);
  const [requested, setRequested] = useState(() => gateElement()?.hasAttribute("data-requested") ?? false);

  useEffect(() => {
    const gate = gateElement();
    if (!gate) return;
    const onClick = () => {
      const st = useStore.getState();
      if (st.entered) return;
      startAudio(st.muted); // inside the click, so browsers let the music start
      setRequested(true);
    };
    gate.addEventListener("click", onClick);
    return () => gate.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (!requested || !ready || useStore.getState().entered) return;
    const st = useStore.getState();
    startAudio(st.muted); // already started, unless the click came before this script ran
    st.enter();
  }, [requested, ready]);

  useEffect(() => {
    const gate = gateElement();
    if (!gate) return;
    if (entered) {
      gate.dataset.state = "leaving";
      gate.tabIndex = -1;
      gate.setAttribute("aria-hidden", "true");
      const timer = setTimeout(() => gate.remove(), LEAVE_MS);
      return () => clearTimeout(timer);
    }
    const loading = !ready || requested; // after a click it goes straight in, so it stays on the dots till then
    gate.dataset.state = loading ? "loading" : "ready";
    gate.setAttribute("aria-busy", String(loading));
    gate.setAttribute("aria-label", loading ? "loading" : "enter site");
  }, [ready, requested, entered]);

  return null;
}
