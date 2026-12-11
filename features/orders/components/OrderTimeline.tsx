import {
  ORDER_STATUS_COPY,
  TRACKING_STEPS,
  type OrderStatus,
} from "@/features/orders/lib/order-status";
import type { OrderDTO } from "@/features/orders/lib/order-types";
import styles from "@/features/orders/components/orders.module.css";

/** Which timestamp on the order records each step being reached. */
const STEP_TIMESTAMP: Record<
  (typeof TRACKING_STEPS)[number],
  keyof Pick<OrderDTO, "placedAt" | "confirmedAt" | "shippedAt" | "deliveredAt">
> = {
  Pending: "placedAt",
  Confirmed: "confirmedAt",
  Shipped: "shippedAt",
  Delivered: "deliveredAt",
};

function formatStamp(iso: string | undefined) {
  if (!iso) return null;
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * The vertical progress rail on /track and /my-orders/[orderNumber], newest
 * step at the top. Reached steps are solid white; the current one is
 * iridescent with a soft halo; steps still ahead are hollow and dimmed.
 *
 * Cancelled and Returned both stop the timeline rather than advancing through
 * it, so each gets its own notice instead of a rail frozen at whatever stage
 * the order left the sequence at.
 */
export default function OrderTimeline({ order }: { order: OrderDTO }) {
  if (order.status === "Cancelled" || order.status === "Returned") {
    const cancelled = order.status === "Cancelled";
    const stamp = formatStamp(cancelled ? order.cancelledAt : order.returnedAt);

    return (
      <div
        className={
          cancelled
            ? "border-destructive/45 bg-destructive/[0.06] rounded-[10px] border p-6 md:p-8"
            : "chrome-panel p-6 md:p-8"
        }
      >
        <p
          className={`chrome-label ${
            cancelled ? "text-destructive" : "text-white/70"
          }`}
        >
          {ORDER_STATUS_COPY[order.status].label}
        </p>
        <p className="font-plain mt-3 text-[15px] leading-relaxed text-white/70">
          {ORDER_STATUS_COPY[order.status].description}{" "}
          {cancelled
            ? "If this is a surprise, please call us. Nothing has been charged."
            : "If you're expecting a refund and haven't had it, please call us."}
        </p>
        {stamp && (
          <p className="font-plain mt-4 text-[12px] text-white/55 tabular-nums">
            {stamp}
          </p>
        )}
      </div>
    );
  }

  const reachedIndex = TRACKING_STEPS.indexOf(
    order.status as (typeof TRACKING_STEPS)[number],
  );
  // Newest first.
  const steps = [...TRACKING_STEPS].reverse();

  return (
    <ol className="chrome-panel p-6 md:p-8">
      {steps.map((step, position) => {
        const stepIndex = TRACKING_STEPS.indexOf(step);
        const reached = reachedIndex >= stepIndex;
        const isCurrent = reachedIndex === stepIndex;
        const stamp = formatStamp(order[STEP_TIMESTAMP[step]]);
        const isLast = position === steps.length - 1;
        // The segment below a dot leads to the previous step, so it is lit
        // once this step has been reached.
        const railLit = reached;

        return (
          <li
            key={step}
            aria-current={isCurrent ? "step" : undefined}
            className={`relative flex gap-5 ${isLast ? "" : "pb-9"}`}
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute top-5 bottom-0 left-[5px] w-px ${
                  railLit ? "bg-white/70" : "bg-white/15"
                }`}
              />
            )}
            <span
              aria-hidden="true"
              className="relative z-[1] mt-1 grid size-[11px] shrink-0 place-items-center"
            >
              {isCurrent && <span className={styles.pulse} />}
              <span
                className={`relative size-[11px] rounded-full ${
                  isCurrent
                    ? styles.irid
                    : reached
                      ? "bg-foreground"
                      : "border border-white/30 bg-[#0c0c0c]"
                }`}
              />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3
                  className={`chrome-label ${
                    isCurrent
                      ? "chrome-irid-text"
                      : reached
                        ? "text-foreground"
                        : "text-white/50"
                  }`}
                >
                  {ORDER_STATUS_COPY[step as OrderStatus].label}
                </h3>
                {stamp && (
                  <span className="font-plain text-[12px] text-white/55 tabular-nums">
                    {stamp}
                  </span>
                )}
              </div>
              <p
                className={`font-plain mt-1.5 text-[14px] leading-relaxed ${
                  reached ? "text-white/70" : "text-white/50"
                }`}
              >
                {reached
                  ? ORDER_STATUS_COPY[step as OrderStatus].description
                  : "Not yet reached."}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
