import { motion } from "motion/react";
import { sfxPop } from "../audio/engine";
import { site, type LinkId } from "../content";
import { useStore } from "../store";
import { BehanceIcon, InstagramIcon, TikTokIcon, YouTubeIcon } from "./icons";

const ICONS: Record<LinkId, typeof InstagramIcon> = { instagram: InstagramIcon, tiktok: TikTokIcon, youtube: YouTubeIcon, behance: BehanceIcon };

const rise = (delay: number, y = 12) => ({
  initial: { opacity: 0, y, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const, delay },
});

/** name + about, in the open sky above gubby */
export function Hero() {
  const entered = useStore((s) => s.entered);
  if (!entered) return null;
  return (
    <header className="hero">
      <motion.h1 className="hero-title" {...rise(0.1, -10)}>
        <span className="title-ink">{site.name}</span>
      </motion.h1>
      <div className="hero-mid">
        <motion.p className="hero-bio" {...rise(0.25)}>
          {site.bio}
        </motion.p>
      </div>
    </header>
  );
}

/** kits button + socials along the bottom, over the globe */
export function Links() {
  const entered = useStore((s) => s.entered);
  if (!entered) return null;
  return (
    <motion.nav className="links" aria-label="links" {...rise(0.55, 14)}>
      <a className="btn" href={site.cta.href} target="_blank" rel="noreferrer" onPointerEnter={() => sfxPop(1)}>
        {site.cta.label}
      </a>
      <div className="links-row">
        {site.links.map((l) => {
          const Icon = ICONS[l.id];
          return (
            <a
              key={l.id}
              className="icon-link"
              href={l.href}
              target="_blank"
              rel="noreferrer"
              aria-label={l.label}
              onPointerEnter={() => sfxPop(1.25)}
            >
              <Icon className="size-[21px]" />
            </a>
          );
        })}
      </div>
    </motion.nav>
  );
}
