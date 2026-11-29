import { smoothstep } from "../art/rand";

// Positions are fractions of the original cutout, measured from its top left.
type Joint = readonly [pivotX: number, pivotY: number, centerX: number, centerY: number, radiusX: number, radiusY: number];
type Pose = {
  angles: [number, number, number]; // radians in joint order
  squash?: number;
  flight?: { x: number; y: number; tilt: number; rise: number };
};
export type CharacterRig = {
  joints: readonly Joint[];
  /** A rigid region in cutout coordinates, with feathering outside its edges. */
  protectedArea?: readonly [left: number, top: number, right: number, bottom: number];
  pose: (seconds: number) => Pose;
};

const TAU = 2 * Math.PI;
const cycle = (time: number, duration: number) => Math.sin((time / duration) * TAU);

function wave(time: number, repeat: number, start: number, duration: number, swing: number) {
  const phase = (time % repeat) - start;
  const envelope = smoothstep(0, 0.32, phase) * (1 - smoothstep(duration - 0.35, duration, phase));
  return envelope * (0.74 + 0.26 * cycle(phase, swing));
}

export const characterRigs = {
  sackboy: {
    joints: [
      [0.52, 0.507, 0.44, 0.23, 0.48, 0.36], // neck
      [0.64, 0.62, 0.87, 0.67, 0.31, 0.17], // waving shoulder
      [0.35, 0.62, 0.16, 0.74, 0.28, 0.19], // other shoulder
    ],
    pose: (t) => ({
      angles: [0.095 * cycle(t, 4.6), -0.56 * wave(t, 7.6, 0.3, 1.9, 0.57), 0.07 * cycle(t, 3.8)],
      squash: 0.017 * cycle(t, 2.8),
    }),
  },
  oddsock: {
    joints: [
      [0.57, 0.43, 0.63, 0.21, 0.43, 0.32], // head
      [0.295, 0.425, 0.105, 0.31, 0.25, 0.22], // raised paw
    ],
    pose: (t) => ({
      angles: [0.13 * cycle(t + 0.5, 4.2), 0.45 * wave(t, 8.1, 2.1, 1.6, 0.60), 0],
      squash: 0.023 * cycle(t + 1, 3.6),
    }),
  },
  swoop: {
    joints: [
      [0.15, 0.43, 0.075, 0.205, 0.143, 0.36], // far wing
      [0.56, 0.545, 0.82, 0.52, 0.33, 0.155], // near wing
    ],
    protectedArea: [0.17, 0.12, 0.64, 0.48], // both eyes and the beak ride on the body
    pose: (t) => {
      const phase = (t / 11.6) * TAU;
      const sweep = Math.sin(phase);
      const rise = (1 - Math.cos(phase)) / 2;
      const flap = cycle(t, 0.65);
      return {
        angles: [-0.43 * cycle(t - 0.06, 0.65), 0.38 * flap, 0],
        flight: { x: sweep, y: -0.76 * rise + 0.12 * sweep + 0.025 * flap, tilt: 0.14 * sweep + 0.035 * flap, rise },
      };
    },
  },
  toggle: {
    joints: [
      [0.69, 0.385, 0.86, 0.20, 0.24, 0.33], // raised arm
      [0.18, 0.48, 0.105, 0.765, 0.18, 0.33], // low arm
    ],
    pose: (t) => ({
      angles: [-0.41 * wave(t, 9.4, 3.1, 2.15, 0.66), 0.09 * cycle(t + 0.4, 4.3), 0],
      squash: 0.048 * cycle(t + 0.7, 2.2),
    }),
  },
} satisfies Record<string, CharacterRig>;

export type CharacterId = keyof typeof characterRigs;
