import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { startAudio } from "../audio/engine";
import { useStore } from "../store";

/** how far the loading screen's label (index.html) is into its pulse, so this one carries on in step */
function bootPulsePhase() {
  const t = document.querySelector(".boot-label")?.getAnimations?.()[0]?.currentTime;
  return typeof t === "number" ? `${-t}ms` : undefined;
}

/**
 * The entry screen. It takes over from index.html's loading screen and looks the same ("loading…") until the
 * scene is ready, then turns into "click to enter". A click while it's still loading is kept, and enters as
 * soon as the scene is ready.
 */
export function Gate({ ready }: { ready: boolean }) {
  const entered = useStore((s) => s.entered);
  const [requested, setRequested] = useState(false);
  const [pulseDelay] = useState(bootPulsePhase); // read before React replaces the loading screen

  useEffect(() => {
    if (requested && ready && !entered) useStore.getState().enter();
  }, [requested, ready, entered]);

  const enter = () => {
    const st = useStore.getState();
    if (st.entered || requested) return;
    startAudio(st.muted);
    if (ready) st.enter();
    else setRequested(true);
  };

  const label = ready && !requested ? "click to enter" : "loading…";

  return (
    <AnimatePresence>
      {!entered && (
        <motion.button
          type="button"
          onClick={enter}
          className="gate"
          exit={{ opacity: 0, transition: { duration: 0.38, ease: "easeOut" } }}
          aria-label={ready ? "enter site" : "loading"}
          aria-busy={!ready}
          autoFocus
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={label}
              className="gate-label"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.2 } }}
              transition={{ duration: 0.35 }}
            >
              <span className="gate-pulse" style={label === "loading…" ? { animationDelay: pulseDelay } : undefined}>
                {label}
              </span>
            </motion.span>
          </AnimatePresence>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
