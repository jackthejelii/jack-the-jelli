import { Suspense } from "react";
import type { Metadata } from "next";
import "./globals.css";
import RouteProgress from "@/components/layout/RouteProgress";
import SmoothScroll from "@/components/layout/SmoothScroll";
import { Toaster } from "@/components/ui/sonner";
import AttributionCapture from "@/features/tracking/components/AttributionCapture";
import TrackingRoot from "@/features/tracking/components/TrackingRoot";
import { bodyFont, inter, titleFont } from "@/lib/fonts";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  // Lets `openGraph.images` (and any `alternates.canonical` added per page)
  // be written as a relative path — Next resolves them against this origin.
  metadataBase: new URL(SITE_URL),
  title: {
    // What `/` and any page that declares no title of its own renders.
    default: "Jack The Jelli | They’re jelly of the gear",
    // Every child page now supplies only its own name — "The Collections",
    // "Contact", a product's name — and the brand is appended here. Pages used
    // to hand-write the suffix, which worked until one of them forgot to.
    // `absolute` is still available to any page that needs to opt out.
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Handmade faux leather wallets built for daily carry and the occasional second look. Pull one out and watch the table go quietly jelly.",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    // Deliberately no `title`/`description`/`url` here. `openGraph` is
    // inherited wholesale by any page that doesn't declare its own, so setting
    // them would stamp the homepage's copy onto every shared product link.
    // Left blank, Next fills og:title/og:description from each page's own
    // `title`/`description`, and the image below still applies everywhere.
    images: [
      {
        // 1200x630 (1.91:1), the shape Messenger, WhatsApp, X and LinkedIn
        // render, so nothing gets centre-cropped. It's the square
        // link-preview.jpg logo letterboxed on black. When replacing it, use
        // a new filename too: Facebook caches previews by image URL.
        url: "/link-preview-v2.jpg",
        width: 1200,
        height: 630,
        alt: "Jack The Jelli",
      },
    ],
  },
  // No `twitter` block: Next derives twitter:title/description/image from
  // `openGraph` and picks `summary_large_image` whenever an image is present.
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  /* No height on <html> — deliberately. Lenis (SmoothScroll below) tracks
   page height with a ResizeObserver on document.documentElement, and a
   ResizeObserver watches the *content box*: `height: 100%` pins that box
   to the viewport, so it never fires as content loads and Lenis is left
   clamping every wheel event against the height the page had at
   hydration. The page then hard-stops mid-scroll with no native fallback,
   because Lenis preventDefault()s the wheel before it clamps. Lenis ships
   `html.lenis, html.lenis body { height: auto }` in lenis.css for exactly
   this reason (imported in app/globals.css); leaving it off here means the
   two agree instead of overriding each other. Hence min-h-dvh on <body>
   rather than min-h-full: a percentage min-height needs a sized parent,
   and <html> no longer is one. */
  return (
    <html
      lang="en"
      className={`${titleFont.variable} ${bodyFont.variable} ${inter.variable}`}
    >
      <body className="text-primary m-0 flex min-h-dvh flex-col font-sans antialiased">
        {/* Storefront chrome (nav + footer) lives in app/(storefront)/layout.tsx
            so /admin opts out by route rather than by a pathname check. */}
        {children}
        {/* Mounted at the root, above every route group, so one bar serves the
            storefront, the auth pages and /admin alike. */}
        <RouteProgress />
        {/* Meta Pixel + GA4: loads them once and sends one page view per
            route. useSearchParams needs this Suspense boundary under
            cacheComponents; it renders nothing, so the fallback is empty. */}
        <Suspense fallback={null}>
          <TrackingRoot />
        </Suspense>
        {/* Lenis smooth scroll. Renders nothing and binds to the window, so it
            covers every route group. It runs at every OS motion setting — the
            reduced-motion opt-out was removed with the rest of the project's
            reduced-motion handling (see the note in app/globals.css). */}
        <SmoothScroll />
        <Toaster />
        {/* Saves the arrival link's campaign tags for the order form. Reads
            only window.location on mount; the Suspense boundary keeps it out
            of the prerendered shell under cacheComponents. */}
        <Suspense fallback={null}>
          <AttributionCapture />
        </Suspense>
      </body>
    </html>
  );
}
