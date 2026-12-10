import type { Metadata } from "next";
import TestHomepage from "@/features/test-homepage/components/TestHomepage";

/**
 * EXPERIMENT — homepage redesign study. Lives outside the (storefront) group so
 * it brings its own chrome and leaves the live nav/footer untouched.
 *
 * To revert: delete this folder and features/test-homepage. Nothing else
 * references either.
 */
export const metadata: Metadata = {
  title: "Test homepage",
  robots: { index: false, follow: false },
};

export default function TestHomepagePage() {
  return <TestHomepage />;
}
