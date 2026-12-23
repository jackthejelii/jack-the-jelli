"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  initTracking,
  takeSkippedPageView,
  trackContact,
  trackPageView,
} from "@/features/tracking/lib/track";

/**
 * Loads the Meta Pixel and GA4 once per document, sends one page view per
 * route (first render included, half-typed searches not), and reports clicks
 * on the shop's phone number and Instagram links. Mounted in the root layout
 * inside Suspense (useSearchParams); renders nothing. Every call below is a
 * no-op on /admin, on token-bearing pages, off the production host and without
 * IDs — see features/tracking/lib/track.ts.
 */
export default function TrackingRoot() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  // Survives StrictMode's dev double-invoke, so one route is one page view.
  const lastTracked = useRef<string | null>(null);

  useEffect(() => {
    initTracking();
  }, []);

  useEffect(() => {
    const key = `${pathname}?${search}`;
    if (lastTracked.current === key) return;
    lastTracked.current = key;
    if (takeSkippedPageView(search ? key : pathname)) return;
    trackPageView();
  }, [pathname, search]);

  useEffect(() => {
    // Capture phase on the document: one listener for every link on every
    // page, and it still sees the click if a component stops propagation.
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest("a[href]");
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      if (href.startsWith("tel:")) trackContact("phone");
      else if (href.includes("instagram.com/")) trackContact("instagram");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
