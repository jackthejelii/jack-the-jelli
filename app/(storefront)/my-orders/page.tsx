import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-guard";
import OrderHistoryEmpty from "@/features/orders/components/OrderHistoryEmpty";
import OrderHistoryList from "@/features/orders/components/OrderHistoryList";
import { getOrdersForUser } from "@/features/orders/lib/orders";

export const metadata: Metadata = {
  title: "My Orders",
  robots: { index: false, follow: false },
};

/**
 * The signed-in tracking path. Guests use /track instead — checkout never
 * required an account, so neither can this.
 *
 * Orders placed as a guest appear here two ways: the sign-in hook in
 * lib/auth.ts attaches any order whose guestEmail matches the user's verified
 * email, and signing up from a confirmation screen attaches that one order
 * outright (features/checkout/lib/claim-actions.ts).
 */
export default async function MyOrdersPage({
  searchParams,
}: {
  /** Set by /claim after an order is attached on the way back from Google. */
  searchParams: Promise<{ claimed?: string }>;
}) {
  const session = await requireAuth("/my-orders");
  const [{ claimed }, orders] = await Promise.all([
    searchParams,
    getOrdersForUser(session.user.id),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-5 pt-32 pb-32 md:px-10 md:pt-40">
      <header className="border-border flex flex-wrap items-end justify-between gap-6 border-b pb-10">
        <div>
          <p className="chrome-label text-white/55">(01) — Account</p>
          <h1 className="chrome-display mt-3 text-[clamp(3rem,9vw,7.5rem)]">
            My orders
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-white/65">
            Every order placed with this account, newest first.
          </p>
        </div>

        {orders.length > 0 && (
          <p className="text-right">
            <span className="chrome-display chrome-outline-text block text-[clamp(3rem,7vw,5.5rem)] tabular-nums">
              {String(orders.length).padStart(2, "0")}
            </span>
            <span className="chrome-label mt-3 block text-white/55">
              {orders.length === 1 ? "Order" : "Orders"}
            </span>
          </p>
        )}
      </header>

      {claimed === "1" && orders.length > 0 && (
        <div className="chrome-panel mt-8 px-6 py-5">
          <p className="chrome-label chrome-irid-text w-fit">
            Added to your account
          </p>
          <p className="mt-2 text-[15px] leading-relaxed text-white/75">
            Your order now lives here, alongside every future one.
          </p>
        </div>
      )}

      <div className="mt-6">
        {orders.length === 0 ? (
          <OrderHistoryEmpty />
        ) : (
          <OrderHistoryList orders={orders} />
        )}
      </div>
    </div>
  );
}
