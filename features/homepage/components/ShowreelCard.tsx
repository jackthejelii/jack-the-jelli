"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "@/features/homepage/homepage.module.css";

/**
 * The "SHOWREEL" card in the hero's bottom-right corner.
 *
 * Plays public/media/hero/showreel-v1.mp4: a 720×960 (3:4 portrait), 11-second,
 * silent H.264 clip (~1 MB), transcoded from the 2160×2880 master. The card is
 * never wider than 220px, so 720px wide is still sharper than any retina
 * screen needs. The poster is the clip's first frame.
 *
 * The card only shows from `md` up (its wrapper in Homepage.tsx is
 * `hidden md:block`), but CSS hiding doesn't stop a <video> downloading. So
 * nothing (video or poster) is attached until a min-width:768px query
 * matches, and even then only once the page itself has finished loading.
 *
 * The label doubles as a play/pause button: anything that moves on its own
 * for more than five seconds needs a way to stop it (WCAG 2.2.2). Under the
 * OS "Reduce motion" setting the clip starts paused on its poster and only
 * plays when asked (see the motion note in app/globals.css).
 *
 * `/media/*` is served `immutable` (next.config.ts), so re-encoding means a
 * new `-v2` filename, never overwriting these files in place.
 */
const SHOWREEL_SRC = "/media/hero/showreel-v1.mp4";
const SHOWREEL_POSTER = "/media/hero/showreel-poster-v1.webp";
const DESKTOP = "(min-width: 768px)";

export default function ShowreelCard() {
  const ref = useRef<HTMLVideoElement>(null);
  const [load, setLoad] = useState(false);
  const [time, setTime] = useState("0:00");
  const [playing, setPlaying] = useState(false);
  // Whether the clip should play once it can. Off under reduced motion until
  // the visitor presses play; a ref so onCanPlay reads the latest value.
  const wantPlay = useRef(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      wantPlay.current = false;
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP);
    let pageLoaded = document.readyState === "complete";

    const check = () => {
      if (pageLoaded && mq.matches) setLoad(true);
    };
    const onPageLoad = () => {
      pageLoaded = true;
      check();
    };

    check();
    if (!pageLoaded)
      window.addEventListener("load", onPageLoad, { once: true });
    mq.addEventListener("change", check);
    return () => {
      window.removeEventListener("load", onPageLoad);
      mq.removeEventListener("change", check);
    };
  }, []);

  useEffect(() => {
    if (load) ref.current?.load();
  }, [load]);

  return (
    <div className={`${styles.showreel} w-[190px] lg:w-[220px]`}>
      <div className="flex items-center justify-between px-1 pt-0.5 pb-1.5">
        <button
          type="button"
          onClick={() => {
            const v = ref.current;
            if (!v) return;
            if (playing) {
              wantPlay.current = false;
              v.pause();
            } else {
              wantPlay.current = true;
              v.play().catch(() => {});
            }
          }}
          aria-label={playing ? "Pause showreel" : "Play showreel"}
          disabled={!load}
          className={`${styles.label} -m-1 flex cursor-pointer items-center gap-1.5 p-1 focus-visible:outline-1 focus-visible:outline-current disabled:cursor-default`}
        >
          {playing ? (
            <Pause className="h-2.5 w-2.5 fill-current" strokeWidth={0} />
          ) : (
            <Play className="h-2.5 w-2.5 fill-current" strokeWidth={0} />
          )}
          Showreel
        </button>
        <span className={`${styles.label} tabular-nums`}>{time}</span>
      </div>
      <div className="relative aspect-[3/4] overflow-hidden bg-black">
        <video
          ref={ref}
          aria-hidden="true"
          tabIndex={-1}
          muted
          loop
          playsInline
          preload="none"
          poster={load ? SHOWREEL_POSTER : undefined}
          onCanPlay={() => {
            if (wantPlay.current) ref.current?.play().catch(() => {});
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => {
            const s = Math.floor(e.currentTarget.currentTime);
            setTime(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
          }}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-700",
            load ? "opacity-100" : "opacity-0",
          )}
        >
          {load && <source src={SHOWREEL_SRC} type="video/mp4" />}
        </video>
      </div>
    </div>
  );
}
