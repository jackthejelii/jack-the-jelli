"use client";

import { useActionState, useState } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  createCoupon,
  updateCoupon,
} from "@/features/admin/lib/coupon-actions";
import {
  expiryToDateInput,
  type AdminCouponDTO,
} from "@/features/admin/lib/coupon-schema";
import {
  emptyFormState,
  type AdminFormState,
} from "@/features/admin/lib/form-state";
import {
  boxedInputClassName,
  fieldLabelClassName,
} from "@/features/admin/lib/product-form";
import { cn } from "@/lib/utils";

/** Create when no coupon is given, edit when one is. */
export default function CouponFormDialog({
  coupon,
}: {
  coupon?: AdminCouponDTO;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {coupon ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Edit ${coupon.code}`}
            className="text-muted-foreground hover:text-foreground rounded-none"
          >
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button
            type="button"
            className="rounded-none px-6 py-5 text-xs tracking-widest uppercase"
          >
            <Plus className="size-4" />
            New coupon
          </Button>
        )}
      </DialogTrigger>

      <DialogContent
        data-lenis-prevent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>{coupon ? "Edit coupon" : "New coupon"}</DialogTitle>
          <DialogDescription>
            Takes a percentage off the products in an order. Delivery is never
            discounted.
          </DialogDescription>
        </DialogHeader>

        {/* Its own component so closing the dialog unmounts it, and reopening
            starts clean instead of showing the last attempt's errors. */}
        <CouponForm coupon={coupon} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function CouponForm({
  coupon,
  onSaved,
}: {
  coupon?: AdminCouponDTO;
  onSaved: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    async (previous: AdminFormState, formData: FormData) => {
      const save = coupon ? updateCoupon : createCoupon;
      const result = await save(previous, formData);
      if (result.ok) {
        toast.success(result.message);
        onSaved();
      } else if (result.message) {
        toast.error(result.message);
      }
      return result;
    },
    emptyFormState,
  );

  const locked = coupon?.codeLocked ?? false;
  const { errors, values } = state;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6 pt-2">
      {coupon && <input type="hidden" name="id" value={coupon.id} />}

      <Field data-invalid={Boolean(errors?.code) || undefined}>
        <FieldLabel htmlFor="coupon-code" className={fieldLabelClassName}>
          Code
        </FieldLabel>
        {/* Monospace wherever a code is shown: the shop's display face can't be
            trusted to tell capitals from small letters, and here they matter. */}
        <Input
          id="coupon-code"
          name="code"
          defaultValue={values?.code ?? coupon?.code ?? ""}
          readOnly={locked}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby="coupon-code-help"
          aria-invalid={Boolean(errors?.code)}
          className={cn(
            boxedInputClassName,
            "font-mono md:text-base",
            locked && "text-muted-foreground cursor-not-allowed",
          )}
        />
        <FieldDescription id="coupon-code-help">
          {locked
            ? "An order already shows this code, so it can't be renamed."
            : "Customers must type it exactly like this, including capitals. Letters, numbers and hyphens only."}
        </FieldDescription>
        <FieldError>{errors?.code}</FieldError>
      </Field>

      <Field data-invalid={Boolean(errors?.percent) || undefined}>
        <FieldLabel htmlFor="coupon-percent" className={fieldLabelClassName}>
          Percent off
        </FieldLabel>
        <Input
          id="coupon-percent"
          name="percent"
          inputMode="numeric"
          autoComplete="off"
          defaultValue={values?.percent ?? coupon?.percent ?? ""}
          aria-invalid={Boolean(errors?.percent)}
          className={boxedInputClassName}
        />
        <FieldError>{errors?.percent}</FieldError>
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field data-invalid={Boolean(errors?.expiresOn) || undefined}>
          <FieldLabel
            htmlFor="coupon-expires-on"
            className={fieldLabelClassName}
          >
            Last day (optional)
          </FieldLabel>
          <Input
            id="coupon-expires-on"
            name="expiresOn"
            type="date"
            defaultValue={
              values?.expiresOn ??
              (coupon?.expiresAt ? expiryToDateInput(coupon.expiresAt) : "")
            }
            aria-describedby="coupon-expires-on-help"
            aria-invalid={Boolean(errors?.expiresOn)}
            className={boxedInputClassName}
          />
          <FieldDescription id="coupon-expires-on-help">
            Works until the end of this day, Bangladesh time.
          </FieldDescription>
          <FieldError>{errors?.expiresOn}</FieldError>
        </Field>

        <Field data-invalid={Boolean(errors?.maxUses) || undefined}>
          <FieldLabel htmlFor="coupon-max-uses" className={fieldLabelClassName}>
            Max uses (optional)
          </FieldLabel>
          <Input
            id="coupon-max-uses"
            name="maxUses"
            inputMode="numeric"
            autoComplete="off"
            defaultValue={values?.maxUses ?? coupon?.maxUses ?? ""}
            aria-describedby="coupon-max-uses-help"
            aria-invalid={Boolean(errors?.maxUses)}
            className={boxedInputClassName}
          />
          <FieldDescription id="coupon-max-uses-help">
            Total orders, across all customers.
          </FieldDescription>
          <FieldError>{errors?.maxUses}</FieldError>
        </Field>
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="sm">
            Cancel
          </Button>
        </DialogClose>
        <Button
          type="submit"
          size="sm"
          disabled={pending}
          className="rounded-none"
        >
          {pending && <Loader2 className="size-3.5 animate-spin" />}
          {coupon ? "Save coupon" : "Create coupon"}
        </Button>
      </DialogFooter>
    </form>
  );
}
