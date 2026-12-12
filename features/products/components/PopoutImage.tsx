"use client";

import { useEffect, useRef } from "react";
import styles from "@/features/products/popout.module.css";

/**
 * The product-card pop-out: the wallet floats above the card, always.
 *
 * Wrap the card's photograph in this, inside the light well, and put
 * `data-popout-host` on the card itself.
 *
 * At rest the wallet hangs lifted over a perspective floor grid that scrolls
 * toward the viewer, bobbing and swaying on a slow loop with its contact
 * shadow breathing in time beneath it. Hovering anywhere on the card (caption
 * and buttons included) freezes all of it in place, so the piece holds still
 * for the shopper looking at it; leaving picks the loop up from the same spot.
 *
 * The photograph multiplies onto the stage, so its white backing becomes the
 * stage's grey and the wallet reads as an object standing above the floor.
 * That leans on product photos being shot on white (see CLAUDE.md); nothing
 * here crops or processes the image itself.
 *
 * Cost control, since this runs on every card in a grid: each card starts at
 * a random point in the loop so a row doesn't bob in lockstep, cards off
 * screen are paused, and the motion only ever touches transform and opacity.
 * Reduced motion keeps the lifted pose with nothing moving.
 */
export default function PopoutImage({
  children,
}: {
  children: React.ReactNode;
}) {
  const stageRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    // Set after mount rather than rendered, so server and client markup match.
    stage.style.setProperty("--phase", `${-Math.random() * 3.2}s`);

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete stage.dataset.offscreen;
      else stage.dataset.offscreen = "true";
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={stageRef} className={styles.stage}>
      <span className={styles.floor} aria-hidden="true" />
      <span className={styles.shadow} aria-hidden="true">
        <span />
      </span>
      <span className={styles.lift}>
        <span className={styles.float}>{children}</span>
      </span>
    </span>
  );
}
