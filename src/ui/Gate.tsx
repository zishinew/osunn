import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { startAudio } from "../audio/engine";
import { useStore } from "../store";

export function Gate({ ready }: { ready: boolean }) {
  const entered = useStore((s) => s.entered);
  const [requested, setRequested] = useState(false);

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

  return (
    <AnimatePresence>
      {!entered && (
        <motion.button
          type="button"
          onClick={enter}
          className="gate"
          exit={{ opacity: 0, transition: { duration: 0.38, ease: "easeOut" } }}
          aria-label={requested ? "loading scene" : "enter site"}
          aria-busy={requested}
          autoFocus
        >
          <motion.span
            className="gate-label"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.25 } }}
            transition={{ duration: 0.35, delay: 0.1 }}
          >
            {requested ? "loading scene…" : "click to enter"}
          </motion.span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
