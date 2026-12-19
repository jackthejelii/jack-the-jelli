"use client";

import { useEffect } from "react";
import { useCartStore } from "@/features/cart/lib/cartStore";
import { lineKey } from "@/features/cart/lib/types";

/**
 * Keeps the order summary steady when a guest signs in on this page.
 *
 * CartSessionSync hands the guest cart to the account and adopts the server's
 * copy, which holds ids and quantities only. Until it is repriced every line
 * would read as a nameless piece at 0 taka. The same lines were on screen a
 * moment earlier, so their names and prices are carried over.
 */
export function useKeepCartOnSignIn(): void {
  useEffect(
    () =>
      useCartStore.subscribe((state, previous) => {
        const guestCartAdopted =
          (previous.ownerId ?? null) === null && state.ownerId != null;
        if (!guestCartAdopted || previous.items.length === 0) return;

        // Every line was sold out, so none was handed over, and the account had
        // no cart saved. Keep them on screen, where they are explained.
        if (state.items.length === 0) {
          useCartStore.setState({ items: previous.items });
          return;
        }

        const known = new Map(
          previous.items.map((line) => [lineKey(line), line]),
        );
        useCartStore.setState({
          items: state.items.map((line) => known.get(lineKey(line)) ?? line),
        });
      }),
    [],
  );
}
