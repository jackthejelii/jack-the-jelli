"use client";

import {
  useActionState,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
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
  COUPON_VALUE_FIELDS,
  expiryToDateInput,
  todayInDhaka,
  type AdminCouponDTO,
} from "@/features/admin/lib/coupon-schema";
import {
  collectValues,
  emptyFormState,
  type AdminFormState,
} from "@/features/admin/lib/form-state";
import {
  boxedInputClassName,
  fieldLabelClassName,
} from "@/features/admin/lib/product-form";
import { cn } from "@/lib/utils";

const SAVE_FAILED = "That didn't save. Check your connection and try again.";

/**
 * Edits that are allowed but probably not what was meant. The server accepts
 * them all: a past last day or a low cap is how an admin stops a code.
 */
function editWarnings(coupon: AdminCouponDTO, formData: FormData): string[] {
  const warnings: string[] = [];

  // Only a newly picked past day warns: an already-expired coupon saved with
  // its last day untouched (say, to fix a typo in the note) changes nothing.
  const expiresOn = String(formData.get("expiresOn") ?? "").trim();
  const storedExpiresOn = coupon.expiresAt
    ? expiryToDateInput(coupon.expiresAt)
    : "";
  if (
    expiresOn !== "" &&
    expiresOn !== storedExpiresOn &&
    expiresOn < todayInDhaka()
  ) {
    warnings.push("This ends the coupon straight away. Save anyway?");
  }

  const maxUsesText = String(formData.get("maxUses") ?? "").trim();
  if (/^\d+$/.test(maxUsesText) && Number(maxUsesText) < coupon.uses) {
    warnings.push(
      `This coupon has already been used ${coupon.uses} ${coupon.uses === 1 ? "time" : "times"}, so a limit of ${Number(maxUsesText)} means it can't be used again. Save anyway?`,
    );
  }

  return warnings;
}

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
      let result: AdminFormState;
      try {
        result = await save(previous, formData);
      } catch {
        // The call never came back, so nothing is known to have saved. Echo
        // the typed values: React clears an uncontrolled form after an action.
        toast.error(SAVE_FAILED);
        return {
          ok: false,
          values: collectValues(formData, COUPON_VALUE_FIELDS),
        };
      }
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

  // Warnings that need a yes before an edit is sent. Cleared as soon as a
  // field changes, so the yes always belongs to what is on screen.
  const [warnings, setWarnings] = useState<string[]>([]);
  const confirmed = useRef(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!coupon) return;
    if (confirmed.current) {
      confirmed.current = false;
      return;
    }
    const found = editWarnings(coupon, new FormData(event.currentTarget));
    if (found.length > 0) {
      event.preventDefault();
      setWarnings(found);
    }
  };

  const confirmSave = (event: MouseEvent<HTMLButtonElement>) => {
    confirmed.current = true;
    setWarnings([]);
    event.currentTarget.form?.requestSubmit();
  };

  const locked = coupon?.codeLocked ?? false;
  const { errors, values } = state;

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      onChange={() => warnings.length > 0 && setWarnings([])}
      noValidate
      className="flex flex-col gap-6 pt-2"
    >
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
            min={todayInDhaka()}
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

      {warnings.length > 0 && (
        <div role="alert" className="flex flex-col gap-2 text-sm">
          {warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="sm">
            Cancel
          </Button>
        </DialogClose>
        {warnings.length > 0 ? (
          <Button
            type="button"
            size="sm"
            onClick={confirmSave}
            className="rounded-none"
          >
            Save anyway
          </Button>
        ) : (
          <Button
            type="submit"
            size="sm"
            disabled={pending}
            className="rounded-none"
          >
            {pending && <Loader2 className="size-3.5 animate-spin" />}
            {pending ? "Saving…" : coupon ? "Save coupon" : "Create coupon"}
          </Button>
        )}
      </DialogFooter>
    </form>
  );
}
