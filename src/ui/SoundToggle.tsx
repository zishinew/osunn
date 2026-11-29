import { motion } from "motion/react";
import { useEffect } from "react";
import { setMuted } from "../audio/engine";
import { useStore } from "../store";
import { SpeakerIcon } from "./icons";

export function SoundToggle() {
  const entered = useStore((s) => s.entered);
  const muted = useStore((s) => s.muted);
  const toggle = useStore((s) => s.toggleMute);

  useEffect(() => setMuted(muted), [muted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "m" && useStore.getState().entered) useStore.getState().toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!entered) return null;
  return (
    <motion.button
      type="button"
      onClick={toggle}
      aria-label={muted ? "unmute sound" : "mute sound"}
      aria-pressed={!muted}
      className="sound-btn"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.6, duration: 0.4 }}
      whileTap={{ scale: 0.92 }}
    >
      <SpeakerIcon muted={muted} className="size-[18px]" />
    </motion.button>
  );
}
