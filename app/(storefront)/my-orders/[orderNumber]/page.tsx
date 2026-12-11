import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth-guard";
import OrderHeader from "@/features/orders/components/OrderHeader";
import OrderReceipt from "@/features/orders/components/OrderReceipt";
import OrderTimeline from "@/features/orders/components/OrderTimeline";
import { getOrderForUser } from "@/features/orders/lib/orders";

export const metadata: Metadata = {
  title: "Order",
  robots: { index: false, follow: false },
};

/**
 * Scoped to the signed-in user by the query itself — getOrderForUser filters
 * on `userId`, so someone else's order number resolves to nothing rather than
 * to a 403 that would confirm the order exists.
 */
export default async function MyOrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const session = await requireAuth("/my-orders");

  // Next has already decoded the param; decoding again would throw a URIError
  // on a crafted path like /my-orders/%zz and turn a 404 into a 500.
  const order = await getOrderForUser(orderNumber, session.user.id);
  if (!order) notFound();

  return (
    <div className="mx-auto max-w-6xl px-5 pt-32 pb-32 md:px-10 md:pt-40">
      <Link
        href="/my-orders"
        className="chrome-label focus-visible:outline-ring mb-10 inline-flex items-center gap-2 text-white/65 transition-colors duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        My orders
      </Link>

      <OrderHeader order={order} as="h1" eyebrow="(01) — Your order" />

      <div className="mt-10 grid items-start gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div>
          <h2 className="chrome-label chrome-rule mb-4 text-white/70">
            Progress
          </h2>
          <OrderTimeline order={order} />
        </div>
        <div className="mt-10 lg:mt-0">
          <h2 className="chrome-label chrome-rule mb-4 text-white/70">
            Receipt
          </h2>
          <OrderReceipt order={order} />
        </div>
      </div>
    </div>
  );
}
