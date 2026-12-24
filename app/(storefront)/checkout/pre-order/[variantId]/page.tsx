import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import MessageScreen, {
  messageScreenActionClass,
} from "@/components/layout/MessageScreen";
import BuyInStockButton from "@/features/checkout/components/BuyInStockButton";
import CheckoutScreen from "@/features/checkout/components/CheckoutScreen";
import { canPreorder } from "@/features/checkout/lib/preorder";
import { getPreorderPiece } from "@/features/checkout/lib/preorder-piece";

export const metadata: Metadata = {
  title: "Pre-order",
  description: "Pre-order your piece. Cash on delivery across Bangladesh.",
  // Nothing here should ever be indexed.
  robots: { index: false, follow: false },
};

/**
 * Checkout for one sold-out colourway, apart from the cart. Guest-first like
 * /checkout. This only decides what to show: placeOrder checks everything
 * again before it takes the order.
 */
export default async function PreorderPage({
  params,
}: {
  params: Promise<{ variantId: string }>;
}) {
  // Stock is read live, so this never belongs in a build or a cache.
  await connection();

  const { variantId } = await params;
  const piece = await getPreorderPiece(variantId);
  if (!piece) notFound();

  if (piece.stock > 0) {
    return (
      <MessageScreen
        title="Back in stock"
        description={`${piece.name} in ${piece.color} is available again, so there is no need to pre-order it.`}
        actions={
          <BuyInStockButton
            piece={piece}
            available={piece.stock}
            className={messageScreenActionClass}
          />
        }
      />
    );
  }

  if (!canPreorder(piece, piece)) {
    return (
      <MessageScreen
        title="Pre-orders are closed"
        description={`${piece.name} in ${piece.color} is sold out and can't be pre-ordered right now.`}
        actions={
          <Link href="/collection" className={messageScreenActionClass}>
            Keep Browsing
          </Link>
        }
      />
    );
  }

  return <CheckoutScreen preorder={piece} />;
}
