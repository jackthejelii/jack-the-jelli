"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "@/features/test-homepage/test-homepage.module.css";

/**
 * The "SHOWREEL" card in the hero's bottom-right corner.
 *
 * Plays public/media/hero/second one (1).mp4 — a 2160×2880 (3:4 portrait),
 * 11-second H.264 clip — so the card is portrait to match. The filename has a
 * space and brackets, hence encodeURI. ~11 MB, so it only starts loading once
 * the page itself has finished, and fades in when it actually plays.
 */
const SHOWREEL_SRC = encodeURI("/media/hero/second one (1).mp4");

export default function ShowreelCard() {
  const ref = useRef<HTMLVideoElement>(null);
  const [load, setLoad] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState("0:00");

  useEffect(() => {
    const go = () => setLoad(true);
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => window.removeEventListener("load", go);
  }, []);

  useEffect(() => {
    if (load) ref.current?.load();
  }, [load]);

  return (
    <div className={`${styles.showreel} w-[190px] lg:w-[220px]`}>
      <div className="flex items-center justify-between px-1 pt-0.5 pb-1.5">
        <span className={`${styles.label} flex items-center gap-1.5`}>
          <Play className="h-2.5 w-2.5 fill-current" strokeWidth={0} />
          Showreel
        </span>
        <span className={`${styles.label} tabular-nums`}>{time}</span>
      </div>
      <div className="relative aspect-[3/4] overflow-hidden bg-black">
        <video
          ref={ref}
          aria-hidden="true"
          tabIndex={-1}
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          onCanPlay={() => ref.current?.play().catch(() => {})}
          onPlaying={() => setPlaying(true)}
          onTimeUpdate={(e) => {
            const s = Math.floor(e.currentTarget.currentTime);
            setTime(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
          }}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-700",
            playing ? "opacity-100" : "opacity-0",
          )}
        >
          {load && <source src={SHOWREEL_SRC} type="video/mp4" />}
        </video>
      </div>
    </div>
  );
}
