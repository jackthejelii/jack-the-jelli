import {
  ORDER_STATUS_COPY,
  ORDER_STATUS_TONE,
  TRACKING_STEPS,
  type OrderStatus,
} from "@/features/orders/lib/order-status";
import styles from "@/features/orders/components/orders.module.css";

/**
 * The status of one order, at list scale: the customer-facing label as a
 * square chip over four segments that fill as the order advances.
 *
 * It is the same object as OrderTimeline on the detail page, drawn at a
 * different zoom — same steps, same "reached" rule, and the same iridescent
 * mark on the step the order is at now — so a row and the page it opens read
 * as one thing.
 *
 * The rail is `aria-hidden` throughout: the chip above it already states
 * where the order is, and a screen reader gains nothing from four unlabelled
 * rules restating it.
 */
export default function OrderProgressRail({ status }: { status: OrderStatus }) {
  const tone = ORDER_STATUS_TONE[status];
  const halted = tone === "halted";
  const cancelled = status === "Cancelled";
  const complete = tone === "complete";

  // -1 for Draft, which isn't a tracking step. It never reaches a customer
  // query anyway, and -1 correctly lights nothing if one ever slips through.
  const reachedIndex = TRACKING_STEPS.indexOf(
    status as (typeof TRACKING_STEPS)[number],
  );

  return (
    <div className="flex min-w-[9rem] flex-col gap-3">
      <span
        className={`chrome-label inline-flex h-6 w-fit items-center border px-2 ${
          cancelled
            ? "border-destructive/60 text-destructive"
            : complete
              ? "border-foreground bg-foreground text-background"
              : halted
                ? "border-white/25 text-white/65"
                : "text-foreground border-white/30"
        }`}
      >
        {ORDER_STATUS_COPY[status].label}
      </span>

      {halted ? (
        // A cancelled or returned order left the sequence rather than finishing
        // it, so a part-filled rail would misreport it as stalled mid-transit.
        // One unbroken rule says "this stopped" instead.
        <span
          aria-hidden="true"
          className={`h-[2px] w-[9rem] ${
            cancelled ? "bg-destructive/45" : "bg-white/20"
          }`}
        />
      ) : (
        <span aria-hidden="true" className="flex gap-1">
          {TRACKING_STEPS.map((step, index) => (
            <span
              key={step}
              className={`h-[2px] w-[2.0625rem] ${
                index === reachedIndex && !complete
                  ? styles.irid
                  : reachedIndex >= index
                    ? "bg-foreground"
                    : "bg-white/15"
              }`}
            />
          ))}
        </span>
      )}
    </div>
  );
}
