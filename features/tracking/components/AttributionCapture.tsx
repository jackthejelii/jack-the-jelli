"use client";

import { useEffect } from "react";
import { captureAttribution } from "@/features/tracking/lib/attribution";

/**
 * Records the arrival link's campaign tags (utm_*, fbclid, gclid) once per
 * page load. Mounted in the root layout; renders nothing.
 *
 * Runs on mount only, not on client-side navigation: tags only ever arrive on
 * the first document a visitor lands on, and in-site links never carry them.
 */
export default function AttributionCapture() {
  useEffect(() => {
    captureAttribution(window.location.href, document.referrer);
  }, []);

  return null;
}
