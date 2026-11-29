import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

export const InstagramIcon = (p: P) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect x="3" y="3" width="18" height="18" rx="5.5" />
    <circle cx="12" cy="12" r="4.2" />
    <circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" />
  </svg>
);

export const TikTokIcon = (p: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M16.6 3c.4 2.3 1.9 3.9 4.1 4.1v3.1c-1.5.1-2.9-.4-4.1-1.2v6.2c0 3.4-2.6 5.8-5.8 5.8-3.3 0-5.8-2.5-5.8-5.6 0-3.4 2.9-6 6.6-5.5v3.2c-1.8-.4-3.4.7-3.4 2.3 0 1.4 1.1 2.4 2.6 2.4 1.6 0 2.7-1 2.7-3V3h3.1z" />
  </svg>
);

export const BagIcon = (p: P) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8z" />
    <path d="M9 10V7a3 3 0 0 1 6 0v3" />
  </svg>
);

export const SpeakerIcon = ({ muted, ...p }: P & { muted: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" />
    {muted ? (
      <path d="M16 9.5l5 5m0-5l-5 5" />
    ) : (
      <>
        <path d="M15.5 9a4 4 0 0 1 0 6" />
        <path d="M18.2 6.5a7.5 7.5 0 0 1 0 11" />
      </>
    )}
  </svg>
);
