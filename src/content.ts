// Everything you'd want to edit lives here.

export const site = {
  name: "osunn",
  tag: "prod.",
  bio: "I've been producing since summer of 2025 and have really grown to love the creative process behind music. I make beats often and also graphic design. If you like what you see/hear, cop one of my kits! <3",
  cta: { label: "get my kits", href: "https://payhip.com/osunn" },
  links: [
    { id: "instagram", label: "instagram", href: "https://www.instagram.com/prod.osunn/" },
    { id: "tiktok", label: "tiktok", href: "https://www.tiktok.com/@prod.osunn" },
    { id: "youtube", label: "youtube", href: "https://youtube.com/@prodbyosunn" },
    { id: "behance", label: "behance", href: "https://be.net/osunn" },
  ],
  /**
   * Background beat ("absent", 156 BPM, A minor). Lives in public/beat.mp3 and starts on "click to enter".
   * `opus` is a smaller copy (public/beat.webm, Opus 160k from the FLAC) for browsers that can play it.
   * `bpm` sets gubby's bounce; `offset` = seconds before beat 1 in the file.
   */
  music: { src: "/beat.mp3", opus: "/beat.webm", bpm: 156, offset: 0.01 } as { src: string; opus?: string; bpm: number; offset?: number },
  /** tiny line at the very bottom of the page */
  disclaimer: "Not affiliated with Sony Interactive Entertainment or Media Molecule.",
  gubbySays: ["hi!!", "boop", ":3", "turn it up", "new kits!", "hehe", "again?", "♪ ♪ ♪", "i'm gubby", "wheee"],
} as const;

export type LinkId = (typeof site.links)[number]["id"];
