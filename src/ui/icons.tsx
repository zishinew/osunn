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

export const YouTubeIcon = (p: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" {...p}>
    <path d="M6.6 5h10.8A4.6 4.6 0 0 1 22 9.6v4.8a4.6 4.6 0 0 1-4.6 4.6H6.6A4.6 4.6 0 0 1 2 14.4V9.6A4.6 4.6 0 0 1 6.6 5zM10 8.9v6.2l5.3-3.1z" />
  </svg>
);

/** "Bē" */
export const BehanceIcon = (p: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" {...p}>
    <g transform="translate(12 12) scale(1.12) translate(-11.3 -12)">
      <path d="M1.5 6h5.1c2.2 0 3.6 1.1 3.6 2.9 0 1.1-.6 1.9-1.5 2.3 1.2.4 2 1.4 2 2.7 0 2.4-1.6 4.1-4.1 4.1H1.5zm2.8 2.3v2.5h2c.9 0 1.4-.45 1.4-1.25S7.2 8.3 6.3 8.3zm0 4.5v3.1h2.3c1.05 0 1.65-.6 1.65-1.55s-.6-1.55-1.65-1.55z" />
      <g transform="translate(-1.4 0)">
        <path d="M22.4 14h-6.2c.1 1.3.9 2.1 2.1 2.1.8 0 1.4-.3 1.7-.9h2.3c-.5 1.7-2 2.8-4 2.8-2.6 0-4.4-1.8-4.4-4.4s1.8-4.5 4.3-4.5c2.6 0 4.3 1.9 4.3 4.6zm-6.2-1.5h3.9c-.1-1.1-.8-1.8-1.9-1.8s-1.8.7-2 1.8z" />
        <path d="M15.4 6.3H21v1.5h-5.6z" />
      </g>
    </g>
  </svg>
);

export const BagIcon =(p: P) => (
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
