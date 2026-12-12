"use client";

import { useEffect, useRef } from "react";
import Logo from "@/components/layout/Logo";
import styles from "@/features/homepage/homepage.module.css";

const TICKER = [
  "Flame Bifold",
  "Hand-embossed",
  "Cash on delivery",
  "Made in Bangladesh",
  "They're jelly of the gear",
  "Faux leather",
];

const TAGLINE = "They're jelly of the gear";

/**
 * The homepage ticker: one line of solid white type that drifts slowly, then
 * speeds up, leans and turns around with the page scroll. Only the tagline is
 * in chrome.
 *
 * The track holds the list twice and is moved by translate3d on every frame;
 * when it has moved one copy's width it jumps back, so the loop is seamless.
 * Reduced motion leaves it still.
 */
export default function HomeTicker() {
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let x = 0;
    let dir = 1;
    let boost = 0;
    let lastY = window.scrollY;
    let last = performance.now();
    let raf = 0;

    const onScroll = () => {
      const dy = window.scrollY - lastY;
      lastY = window.scrollY;
      if (dy !== 0) dir = dy > 0 ? 1 : -1;
      boost = Math.min(boost + Math.abs(dy) * 6, 2400);
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const half = el.scrollWidth / 2;
      x -= dir * (70 + boost) * dt;
      if (x <= -half) x += half;
      if (x > 0) x -= half;
      boost *= 0.92;
      const skew = Math.max(-14, Math.min(14, dir * boost * 0.012));
      el.style.transform = `translate3d(${x}px,0,0) skewX(${-skew}deg)`;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className={`${styles.ticker} my-10 py-5 md:my-16 md:py-6`}>
      <div ref={track} className={styles.tickerTrack}>
        {[0, 1].map((copy) =>
          TICKER.map((word) => (
            <span
              key={`${copy}-${word}`}
              aria-hidden={copy === 1}
              className={`${styles.display} ${styles.tickerItem}`}
            >
              <span className={word === TAGLINE ? styles.iridText : ""}>
                {word}
              </span>
              {/* The brand mark as the separator. Decorative: alt="" and the
                  copy is aria-hidden anyway on the second pass. */}
              <span className={styles.tickerLogo}>
                <Logo alt="" />
              </span>
            </span>
          )),
        )}
      </div>
    </div>
  );
}
