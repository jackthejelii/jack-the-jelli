"use client";

import { useEffect, useState } from "react";
import { newIdempotencyKey } from "@/features/cart/lib/cartStore";
import { MAX_LINE_QTY } from "@/features/cart/lib/limits";

// A pre-order's own quantity and idempotency key. They never touch the cart
// store, so the normal cart stays as it was. Kept for this tab, like the
// checkout draft: a reload or the trip to Google must come back to the same
// key, or a retried submit could become a second order.

interface PreorderLine {
  qty: number;
  key: string;
}

const storageKey = (variantId: string) => `jtj-preorder:${variantId}`;

function save(variantId: string, line: PreorderLine) {
  try {
    window.sessionStorage.setItem(storageKey(variantId), JSON.stringify(line));
  } catch {
    // Storage refused: the line lives as long as the page does.
  }
}

function read(variantId: string): PreorderLine | null {
  try {
    const stored = JSON.parse(
      window.sessionStorage.getItem(storageKey(variantId)) ?? "null",
    ) as Partial<PreorderLine> | null;
    const { qty, key } = stored ?? {};
    return typeof key === "string" &&
      key &&
      Number.isInteger(qty) &&
      qty! >= 1 &&
      qty! <= MAX_LINE_QTY
      ? { qty: qty!, key }
      : null;
  } catch {
    return null;
  }
}

/** Called once the order is placed, so the next pre-order gets a new key. */
export function clearPreorderLine(variantId: string): void {
  try {
    window.sessionStorage.removeItem(storageKey(variantId));
  } catch {
    // Nothing was stored if storage is unavailable.
  }
}

/** `variantId` is undefined on the normal checkout, where this does nothing. */
export function usePreorderLine(variantId: string | undefined) {
  // No key until mount: one made during a server render would be shared.
  const [line, setLine] = useState<PreorderLine>({ qty: 1, key: "" });

  useEffect(() => {
    if (!variantId) return;
    const saved = read(variantId) ?? { qty: 1, key: newIdempotencyKey() };
    save(variantId, saved);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read from sessionStorage after mount, by design
    setLine(saved);
  }, [variantId]);

  function update(next: PreorderLine) {
    if (variantId) save(variantId, next);
    setLine(next);
  }

  return {
    ...line,
    /** A changed quantity is a different order, so the key changes with it. */
    setQty(qty: number) {
      update({
        qty: Math.min(Math.max(1, qty), MAX_LINE_QTY),
        key: newIdempotencyKey(),
      });
    },
    renewKey() {
      update({ qty: line.qty, key: newIdempotencyKey() });
    },
  };
}
