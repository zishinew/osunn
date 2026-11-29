// Audio: the background beat (public/beat.mp3, starts on "click to enter") + tiny UI sfx.
// Exposes a beat clock read from the track itself, so gubby bops exactly on the beat.
import { site } from "../content";

const VOLUME = 0.7;

let ctx: AudioContext | null = null;
let master: GainNode;
let analyser: AnalyserNode;
let freqData: Uint8Array<ArrayBuffer>;
let timeData: Uint8Array<ArrayBuffer>;

/** created at load; it starts downloading once the scene is ready (preloadBeat), so it doesn't slow the page down */
let track: HTMLAudioElement | null = null;
if (typeof window !== "undefined" && site.music.src) {
  track = new Audio();
  const { src, opus } = site.music;
  track.src = opus && track.canPlayType('audio/webm; codecs="opus"') ? opus : src;
  track.loop = true;
  track.preload = "none";
  track.addEventListener("error", () => (track = null));
}

/** start buffering the beat (call once the page's own assets are in) */
export function preloadBeat() {
  if (!track || track.preload === "auto") return;
  track.preload = "auto";
  track.load();
}

const spb = () => 60 / site.music.bpm;

/** call from the enter click: browsers only allow sound that starts inside a user gesture */
export function startAudio(muted: boolean) {
  if (ctx) return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : VOLUME;
  analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.78;
  freqData = new Uint8Array(analyser.frequencyBinCount);
  timeData = new Uint8Array(analyser.fftSize);
  master.connect(analyser).connect(ctx.destination);
  void ctx.resume();
  if (track) {
    ctx.createMediaElementSource(track).connect(master);
    track.muted = muted;
    track.currentTime = 0;
    void track.play().catch(() => {});
  }

  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) {
      void ctx.suspend();
      track?.pause();
    } else {
      void ctx.resume();
      if (track) void track.play().catch(() => {});
    }
  });
}

let muteTimer = 0;
export function setMuted(m: boolean) {
  if (!ctx) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(m ? 0 : VOLUME, ctx.currentTime, 0.08);
  // The gain fades everything out, but iPhones don't always send a media element's sound through Web Audio,
  // so the track would play on at full volume there. Muting the element itself (once the fade is done) makes
  // sure. Its volume can't be set on iOS, but muted can.
  clearTimeout(muteTimer);
  if (!track) return;
  if (m) muteTimer = window.setTimeout(() => track && (track.muted = true), 320);
  else track.muted = false;
}

/** true while the beat is playing (muting only turns the volume down, so the clock keeps going) */
export function musicOn() {
  return !!track && !track.paused && track.currentTime > 0;
}

const t0 = performance.now() / 1000;
/**
 * Continuous beat count. While the track plays it comes from the track's own position (minus the
 * speakers' latency, so the bop lands when you hear the hit); before that, a clock at the same tempo.
 */
export function beatNow() {
  if (track && ctx && musicOn()) {
    const latency = ctx.outputLatency || ctx.baseLatency || 0;
    return (track.currentTime - latency - (site.music.offset ?? 0)) / spb();
  }
  return (performance.now() / 1000 - t0) / spb();
}

/** 0..1 loudness */
export function level() {
  if (!ctx) return 0;
  analyser.getByteTimeDomainData(timeData);
  let sum = 0;
  for (let i = 0; i < timeData.length; i++) {
    const v = (timeData[i] - 128) / 128;
    sum += v * v;
  }
  return Math.min(1, Math.sqrt(sum / timeData.length) * 4);
}

/** n bands 0..1 for the little visualizer */
export function bands(n: number) {
  const out = new Array<number>(n).fill(0);
  if (!ctx) return out;
  analyser.getByteFrequencyData(freqData);
  const usable = Math.floor(freqData.length * 0.55);
  for (let b = 0; b < n; b++) {
    const lo = Math.floor(Math.pow(b / n, 1.6) * usable);
    const hi = Math.max(lo + 1, Math.floor(Math.pow((b + 1) / n, 1.6) * usable));
    let m = 0;
    for (let i = lo; i < hi; i++) m = Math.max(m, freqData[i]);
    out[b] = m / 255;
  }
  return out;
}

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

/** squishy boing when gubby gets poked */
export function sfxBoing(big = false) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(big ? 200 : 260, t);
  o.frequency.exponentialRampToValueAtTime(big ? 900 : 820, t + 0.09);
  o.frequency.exponentialRampToValueAtTime(big ? 300 : 420, t + (big ? 0.42 : 0.28));
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 28;
  const lg = ctx.createGain();
  lg.gain.value = 30;
  lfo.connect(lg).connect(o.frequency);
  const g = ctx.createGain();
  env(g, t, 0.3, 0.01, big ? 0.48 : 0.32);
  o.connect(g).connect(master);
  o.start(t);
  lfo.start(t);
  o.stop(t + 0.55);
  lfo.stop(t + 0.55);
}

/** tiny blip for hovers */
export function sfxPop(pitch = 1) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(620 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(980 * pitch, t + 0.05);
  const g = ctx.createGain();
  env(g, t, 0.1, 0.004, 0.09);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.12);
}
