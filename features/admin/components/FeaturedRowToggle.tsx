"use client";

import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFeaturedChanges } from "@/features/admin/components/FeaturedChanges";
import { cn } from "@/lib/utils";

/**
 * The Featured cell on the inventory table — one click to put a piece in the
 * homepage selection or take it out, without opening the product.
 *
 * The same flag as the checkbox on the product forms (FeaturedToggle), reached
 * from the list instead: curating a strip is a decision made by comparing
 * products against each other, which is the one thing the edit page can't show
 * you.
 *
 * A click only stages the change; FeaturedChanges sends every staged star in
 * one request when the admin presses Apply. A staged star is drawn with a
 * dashed outline so it reads as "not saved yet" next to the saved ones.
 */
export default function FeaturedRowToggle({
  productId,
  productName,
  featured,
}: {
  productId: string;
  /** For the aria-label, so the control names *which* product it features. */
  productName: string;
  featured: boolean;
}) {
  const { shown, toggle, pending } = useFeaturedChanges();
  const on = shown(productId, featured);
  const staged = on !== featured;

  return (
    <div className="flex justify-center">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={pending}
        onClick={() => toggle(productId, featured)}
        aria-pressed={on}
        aria-label={
          on
            ? `Remove ${productName} from the homepage selection`
            : `Feature ${productName} on the homepage`
        }
        title={staged ? "Unsaved — press Apply changes" : undefined}
        className={cn(
          "rounded-none",
          staged && "border-foreground/40 border border-dashed",
          on
            ? "text-foreground hover:text-muted-foreground"
            : "text-muted-foreground/40 hover:text-foreground",
        )}
      >
        <Star className={cn("size-4", on && "fill-current")} />
      </Button>
    </div>
  );
}
