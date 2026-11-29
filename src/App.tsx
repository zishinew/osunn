import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Gate } from "./ui/Gate";
import { Hero, Links } from "./ui/Hero";
import { SoundToggle } from "./ui/SoundToggle";
import { site } from "./content";
import { useStore } from "./store";
import { preloadBeat } from "./audio/engine";
import { grainURL } from "./world/paintSky";
import { HangingClouds } from "./world/HangingClouds";
import { Sky } from "./world/Sky";
import { Stage } from "./world/Stage";

/** dry-brush edge for the title: a little wobble plus a few specks where the paint skipped */
function RoughFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <filter id="rough" x="-5%" y="-15%" width="110%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="3.5" xChannelSelector="R" yChannelSelector="G" result="wobbly" />
        <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="1" seed="9" result="speck" />
        <feColorMatrix in="speck" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -3.2 0 0 0 3.02" result="mask" />
        <feComposite in="wobbly" in2="mask" operator="in" />
      </filter>
    </svg>
  );
}

export default function App() {
  const main = useRef<HTMLElement>(null);
  const entered = useStore((s) => s.entered);
  const [stageReady, setStageReady] = useState(false);
  const [artReady, setArtReady] = useState(false);
  const onStagePrepared = useCallback(() => setStageReady(true), []);

  useEffect(() => {
    document.documentElement.style.setProperty("--grain", `url(${grainURL()})`);
    const gubby = new Image();
    gubby.src = "/gubby.webp";
    const images = [gubby, ...main.current!.querySelectorAll("img")];
    let stale = false;
    Promise.allSettled(images.map((img) => img.decode())).then(() => {
      if (!stale) setArtReady(true);
    });
    return () => { stale = true; };
  }, []);

  // the beat downloads after everything the scene needs, so it doesn't compete with it
  useEffect(() => {
    if (stageReady && artReady) preloadBeat();
  }, [stageReady, artReady]);

  return (
    <MotionConfig reducedMotion="never">
      <main ref={main} className="site fixed inset-0 select-none overflow-hidden" data-entered={entered}>
        <RoughFilter />
        <Sky />
        <HangingClouds entered={entered} />
        <Stage onPrepared={onStagePrepared} />
        <div className="grain" data-reveal="grain" aria-hidden />
        <Hero />
        <Links />
        <p className="disclaimer" data-reveal="fine-print">{site.disclaimer}</p>
        <SoundToggle />
        <Gate ready={stageReady && artReady} />
      </main>
    </MotionConfig>
  );
}
