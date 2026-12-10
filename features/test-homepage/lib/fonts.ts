import { Archivo } from "next/font/google";

/**
 * Heavy grotesk for the experiment's display type. Loaded here, not in the
 * root layout, so only /test-homepage ever downloads it.
 */
export const display = Archivo({
  subsets: ["latin"],
  weight: "800",
  variable: "--font-th-display",
});
