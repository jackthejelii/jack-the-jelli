"use client";

import { FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { fieldLabelClassName } from "@/features/admin/lib/product-form";

/** The switch, its state in words, and a hit area that covers both. */
export default function ToggleRow({
  id,
  name,
  label,
  description,
  checked,
  onChange,
  tone = "neutral",
}: {
  id: string;
  name: string;
  label: string;
  description: React.ReactNode;
  checked: boolean;
  onChange: (next: boolean) => void;
  /** "warning" when being on is the state to worry about. */
  tone?: "neutral" | "warning";
}) {
  const alarming = checked && tone === "warning";

  return (
    <div
      className={`flex flex-col gap-4 border p-5 transition-colors sm:flex-row sm:items-start sm:justify-between sm:gap-8 ${
        alarming
          ? "border-destructive/50 bg-destructive/5"
          : "border-border bg-muted/30"
      }`}
    >
      <div>
        <FieldLabel htmlFor={id} className={fieldLabelClassName}>
          {label}
        </FieldLabel>
        <p className="text-muted-foreground mt-2 max-w-prose text-sm">
          {description}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span
          className={`text-xs font-semibold tracking-widest uppercase ${
            alarming
              ? "text-destructive"
              : checked
                ? "text-foreground"
                : "text-muted-foreground"
          }`}
          aria-hidden="true"
        >
          {checked ? "On" : "Off"}
        </span>
        <Switch
          id={id}
          name={name}
          checked={checked}
          onCheckedChange={onChange}
        />
      </div>
    </div>
  );
}
