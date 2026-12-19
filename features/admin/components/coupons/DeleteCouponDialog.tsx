"use client";

import { useActionState, useState } from "react";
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
import { deleteCoupon } from "@/features/admin/lib/coupon-actions";
import {
  emptyFormState,
  type AdminFormState,
} from "@/features/admin/lib/form-state";

export default function DeleteCouponDialog({
  id,
  code,
  used,
}: {
  id: string;
  code: string;
  /** An order shows this code: it can only be turned off. The server agrees. */
  used: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [, formAction, pending] = useActionState(
    async (previous: AdminFormState, formData: FormData) => {
      let result: AdminFormState;
      try {
        result = await deleteCoupon(previous, formData);
      } catch {
        toast.error("That didn't save. Check your connection and try again.");
        return previous;
      }
      if (result.ok) {
        toast.success(result.message);
        setOpen(false);
      } else {
        toast.error(result.message);
      }
      return result;
    },
    emptyFormState,
  );

  if (used) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled
        aria-label={`Delete ${code}`}
        title="This code has been used, so it can't be deleted. Turn it off instead."
        className="text-muted-foreground rounded-none"
      >
        <Trash2 className="size-4" />
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Delete ${code}`}
          className="text-muted-foreground hover:text-destructive rounded-none"
        >
          <Trash2 className="size-4" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete this coupon?</DialogTitle>
          <DialogDescription>
            <span className="text-foreground font-mono break-all">{code}</span>{" "}
            will stop working straight away, and this cannot be undone. Orders
            that already used it keep their discount. To pause it instead, turn
            it off.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction}>
          <input type="hidden" name="id" value={id} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="sm">
                Never mind
              </Button>
            </DialogClose>
            <Button
              type="submit"
              size="sm"
              variant="destructive"
              disabled={pending}
              className="rounded-none"
            >
              {pending && <Loader2 className="size-3.5 animate-spin" />}
              {pending ? "Deleting…" : "Delete coupon"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
