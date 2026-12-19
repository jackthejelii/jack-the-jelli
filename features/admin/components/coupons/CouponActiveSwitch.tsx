"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { setCouponActive } from "@/features/admin/lib/coupon-actions";
import { emptyFormState } from "@/features/admin/lib/form-state";

export default function CouponActiveSwitch({
  id,
  code,
  active,
}: {
  id: string;
  code: string;
  active: boolean;
}) {
  const [pending, startTransition] = useTransition();

  const toggle = (next: boolean) => {
    startTransition(async () => {
      const body = new FormData();
      body.append("id", id);
      body.append("active", String(next));
      try {
        const result = await setCouponActive(emptyFormState, body);
        if (result.ok) toast.success(result.message);
        else toast.error(result.message);
      } catch {
        // Nothing was revalidated, so the switch falls back to its old position.
        toast.error("That didn't save. Check your connection and try again.");
      }
    });
  };

  return (
    <Switch
      // Derived, not stored: shows the requested position while saving, then
      // the revalidated prop, so a refused change puts the switch back.
      checked={pending ? !active : active}
      onCheckedChange={toggle}
      disabled={pending}
      aria-label={`Coupon ${code}`}
    />
  );
}
