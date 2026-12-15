import type { Metadata } from "next";
import TrackHero, {
  TrackStandfirst,
} from "@/features/orders/components/TrackHero";
import TrackOrderForm from "@/features/orders/components/TrackOrderForm";
import { firstParam } from "@/lib/search-params";

export const metadata: Metadata = {
  title: "Track Your Order",
  description:
    "Drop in your order number and the phone number you gave, and we’ll show you exactly where your gear is, and how long until the compliments start.",
  // `?order=…` prefills the form from a link in a confirmation email, so this
  // page has as many URLs as there are orders. They are all one page.
  alternates: { canonical: "/track" },
};

/**
 * Public, by design: checkout is guest-first, so tracking can't be behind an
 * account either. The order number alone reveals nothing — the lookup requires
 * the phone number the order was placed with.
 */
export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string | string[] }>;
}) {
  const { order } = await searchParams;

  return (
    <div className="mx-auto max-w-6xl px-2 pt-28 pb-32 md:px-3 md:pt-32">
      <TrackHero />
      <div className="px-1 md:px-3">
        <TrackStandfirst />
        <TrackOrderForm defaultOrderNumber={firstParam(order)} />
      </div>
    </div>
  );
}
