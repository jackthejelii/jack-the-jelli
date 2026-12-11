import { Inter } from "next/font/google";
import localFont from "next/font/local";

/**
 * The display typefaces are by Raymond Larabie, released CC0 (public domain)
 * and self-hosted from app/fonts/. Inter comes through next/font/google.
 *
 * - Title face (`titleFont`): titles and display type (`font-heading`,
 *   `font-serif`, every h1–h6, the homepage `.display` class). Quadrangle.
 * - Fragile Bombers (`bodyFont`): everything else: body copy, nav, buttons,
 *   labels (`font-sans`, inherited from <html>; `font-accent` is the same).
 * - Inter (`font-plain`): forms and the information a buyer must read
 *   exactly: prices, delivery charges, materials and specs, order summaries,
 *   receipts and the policy pages.
 *
 * The title face and Fragile Bombers each ship as a single regular weight, so the
 * site sets `font-synthesis: none` rather than let the browser smear a
 * fake bold onto them.
 */
export const titleFont = localFont({
  src: "../app/fonts/Quadrangle.otf",
  weight: "400",
  style: "normal",
  variable: "--font-title",
  display: "swap",
});

export const bodyFont = localFont({
  src: "../app/fonts/FragileBombers.otf",
  weight: "400",
  style: "normal",
  variable: "--font-body",
  display: "swap",
});

export const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-inter",
  display: "swap",
});
