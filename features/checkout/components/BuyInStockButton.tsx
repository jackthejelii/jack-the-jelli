"use client";

import { useRouter } from "next/navigation";
import { useCartStore } from "@/features/cart/lib/cartStore";
import type { PreorderPiece } from "@/features/checkout/lib/preorder-piece";

/**
 * For a piece that came back in stock while it was being pre-ordered: puts it
 * in the normal cart and goes to the normal checkout, where what was typed is
 * still filled in.
 */
export default function BuyInStockButton({
  piece,
  available,
  qty = 1,
  className,
}: {
  piece: PreorderPiece;
  /** Units in stock now. */
  available: number;
  qty?: number;
  className?: string;
}) {
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        addItem(
          {
            productId: piece.productId,
            variantId: piece.variantId,
            slug: piece.slug,
            name: piece.name,
            color: piece.color,
            hex: piece.hex,
            price: piece.price,
            thumbnail: piece.thumbnail,
            maxQty: available,
          },
          Math.min(qty, available),
        );
        router.push("/checkout");
      }}
    >
      Buy it now
    </button>
  );
}
