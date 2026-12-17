"use client";

import { useState } from "react";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSettingsForm } from "@/features/admin/hooks/useSettingsForm";
import {
  boxedInputClassName,
  fieldLabelClassName,
} from "@/features/admin/lib/product-form";
import { updateDiscountSettings } from "@/features/admin/lib/settings-actions";
import {
  SettingsCard,
  SettingsSaveBar,
} from "@/features/admin/components/settings/SettingsCard";
import ToggleRow from "@/features/admin/components/settings/ToggleRow";
import {
  discountAmount,
  MAX_DISCOUNT_PERCENT,
  MIN_DISCOUNT_PERCENT,
} from "@/features/checkout/lib/discount";
import { formatTaka } from "@/features/products/lib/format";
import type { SiteSettings } from "@/lib/settings";

const EXAMPLE_SUBTOTAL = 2000;

/** The member discount. Coupons have their own page, /admin/coupons. */
export default function DiscountSettingsForm({
  settings,
}: {
  settings: SiteSettings;
}) {
  const { state, formAction, pending, isDirty, markDirty } = useSettingsForm(
    updateDiscountSettings,
  );

  // Controlled so the preview follows what is about to be saved.
  const [enabled, setEnabled] = useState(settings.memberDiscountEnabled);
  const [percent, setPercent] = useState(
    String(settings.memberDiscountPercent),
  );

  const typed = /^\d+$/.test(percent.trim()) ? Number(percent) : 0;
  const isValid =
    typed >= MIN_DISCOUNT_PERCENT && typed <= MAX_DISCOUNT_PERCENT;

  return (
    <form action={formAction} onChange={markDirty} noValidate>
      <SettingsCard
        title="Discounts"
        description="What customers get off for having an account. It applies to products only, never delivery, and does not add up with a coupon: the bigger of the two applies."
        footer={<SettingsSaveBar pending={pending} isDirty={isDirty} />}
      >
        <ToggleRow
          id="memberDiscountEnabled"
          name="memberDiscountEnabled"
          label="Member discount"
          checked={enabled}
          onChange={(next) => {
            setEnabled(next);
            markDirty();
          }}
          description="Every signed-in customer gets this at checkout automatically. Turning it off also removes the offer from the sign-up pages."
        />

        <Field
          data-invalid={
            Boolean(state.errors?.memberDiscountPercent) || undefined
          }
        >
          <FieldLabel
            htmlFor="memberDiscountPercent"
            className={fieldLabelClassName}
          >
            Percent off
          </FieldLabel>
          {/* Still submitted while the switch is off, so turning it back on
              brings the same percent back. */}
          <Input
            id="memberDiscountPercent"
            name="memberDiscountPercent"
            inputMode="numeric"
            value={percent}
            onChange={(event) => setPercent(event.target.value)}
            aria-invalid={Boolean(state.errors?.memberDiscountPercent)}
            className={boxedInputClassName}
          />
          <FieldError>{state.errors?.memberDiscountPercent}</FieldError>
        </Field>

        <div className="border-border bg-muted/40 border border-dashed px-5 py-4">
          <p className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
            What this means
          </p>
          <p className="text-foreground mt-2 text-sm">
            {!enabled ? (
              "Signed-in customers pay the same as guests."
            ) : !isValid ? (
              `Enter a whole percent from ${MIN_DISCOUNT_PERCENT} to ${MAX_DISCOUNT_PERCENT} to preview.`
            ) : (
              <>
                A signed-in customer buying {formatTaka(EXAMPLE_SUBTOTAL)} of
                products saves{" "}
                <strong>
                  {formatTaka(discountAmount(EXAMPLE_SUBTOTAL, typed))}
                </strong>
                .
              </>
            )}
          </p>
        </div>
      </SettingsCard>
    </form>
  );
}
