import type { PreorderDTO } from "@/features/orders/lib/order-types";
import { formatOrderDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";

/**
 * A pre-order's promised date: amber in its last week, red once it has passed.
 * Said in words too, so it doesn't rest on the colour alone.
 */
export default function PromisedBy({ preorder }: { preorder: PreorderDTO }) {
  return (
    <span
      className={cn(
        "whitespace-nowrap",
        preorder.due === "late" && "text-destructive font-semibold",
        preorder.due === "soon" && "font-semibold text-amber-700",
      )}
    >
      {formatOrderDate(preorder.promisedAt, { month: "short" })}
      {preorder.due === "late" && " (late)"}
      {preorder.due === "soon" && " (due soon)"}
    </span>
  );
}
