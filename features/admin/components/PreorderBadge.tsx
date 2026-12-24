import { CalendarClock } from "lucide-react";
import PromisedBy from "@/features/admin/components/PromisedBy";
import type { PreorderDTO } from "@/features/orders/lib/order-types";

/** Marks a pre-order and says when it was promised by. */
export default function PreorderBadge({ preorder }: { preorder: PreorderDTO }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div className="border-border bg-muted inline-flex items-center gap-2 border px-3 py-1">
        <CalendarClock className="text-foreground size-3.5 shrink-0" />
        <span className="text-foreground text-[12px] leading-none font-semibold tracking-widest uppercase">
          Pre-order
        </span>
      </div>
      <span className="text-xs">
        By <PromisedBy preorder={preorder} />
      </span>
    </div>
  );
}
