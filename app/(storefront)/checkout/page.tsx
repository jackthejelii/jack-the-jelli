import type { Metadata } from "next";
import CheckoutScreen from "@/features/checkout/components/CheckoutScreen";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your order. Cash on delivery across Bangladesh.",
  // Nothing here should ever be indexed.
  robots: { index: false, follow: false },
};

/**
 * Checkout is deliberately outside proxy.ts's matcher: it's guest-first, and
 * gating it on an account would be fatal when Better Auth requires email
 * verification before sign-in.
 */
export default function CheckoutPage() {
  return <CheckoutScreen />;
}
