"use client";

import { useActionState, useEffect } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { guardAction } from "@/features/admin/hooks/guardAction";
import { emptyFormState } from "@/features/admin/lib/form-state";
import { deleteOrder } from "@/features/admin/lib/order-actions";
import type { OrderStatus } from "@/features/admin/lib/types";
import { hasShipped } from "@/features/orders/lib/order-status";

/** Statuses where the goods are normally still on our shelf. */
const STILL_IN_HAND: readonly OrderStatus[] = ["Pending", "Confirmed"];

/**
 * Erase an order for good, from the order detail page.
 *
 * Success has no toast: the action redirects to the order list, so only a
 * failure ever comes back here as state.
 */
export default function DeleteOrderDialog({
  orderNumber,
  status,
  unitCount,
  stockReturned,
  isPreorder,
}: {
  orderNumber: string;
  status: OrderStatus;
  /** Units on the order — what ticking the checkbox gives back. */
  unitCount: number;
  /** A cancel or restocking return already gave the units back. */
  stockReturned: boolean;
  isPreorder: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    guardAction(deleteOrder),
    emptyFormState,
  );

  useEffect(() => {
    if (state.message && !state.ok) toast.error(state.message);
  }, [state]);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="destructive"
          className="rounded-none tracking-wider uppercase"
        >
          <Trash2 className="size-3.5" />
          Delete order
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete order {orderNumber}?</DialogTitle>
          <DialogDescription>
            This permanently erases the order, including the customer&apos;s
            details and its history. It also leaves your sales reports, and the
            customer can no longer track it. It cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-5 py-2">
          <input type="hidden" name="orderNumber" value={orderNumber} />

          {stockReturned ? (
            <p className="text-muted-foreground text-sm">
              This order&apos;s stock has already been returned.
            </p>
          ) : isPreorder && !hasShipped(status) ? (
            <p className="text-muted-foreground text-sm">
              This pre-order took no stock, so there is none to return.
            </p>
          ) : (
            <label className="border-border flex cursor-pointer items-start gap-3 border p-3">
              <input
                type="checkbox"
                name="restock"
                defaultChecked={STILL_IN_HAND.includes(status)}
                className="accent-foreground mt-0.5 size-4 shrink-0 rounded-none"
              />
              <span>
                <span className="text-foreground block text-sm">
                  Return {unitCount} unit{unitCount === 1 ? "" : "s"} to
                  sellable stock
                </span>
                <span className="text-muted-foreground mt-1 block text-xs">
                  Leave this off if the customer kept the goods or they
                  can&apos;t be sold again.
                </span>
              </span>
            </label>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="sm">
                Never mind
              </Button>
            </DialogClose>
            <Button
              size="sm"
              type="submit"
              variant="destructive"
              disabled={pending}
              className="rounded-none"
            >
              {pending ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Deleting…
                </>
              ) : (
                "Delete permanently"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
