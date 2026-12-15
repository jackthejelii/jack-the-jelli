import OrderPanel from "@/features/admin/components/OrderPanel";
import type { OrderAttributionDTO } from "@/features/orders/lib/order-types";

/**
 * Where this order came from, as the customer's arrival link said — the
 * campaign tags saved at checkout (features/tracking/lib/attribution.ts).
 * Shows only whether there was a Meta or Google ad click, never the click IDs
 * themselves.
 */
export default function OrderAttributionPanel({
  attribution,
}: {
  attribution?: OrderAttributionDTO;
}) {
  if (!attribution) {
    return (
      <OrderPanel title="Source">
        <p className="text-muted-foreground text-sm italic">Direct / unknown</p>
      </OrderPanel>
    );
  }

  const rows: [string, string | undefined][] = [
    ["Source", attribution.source],
    ["Medium", attribution.medium],
    ["Campaign", attribution.campaign],
    ["Content", attribution.content],
    ["Term", attribution.term],
    ["Meta click", attribution.metaClick ? "Yes" : "No"],
    ["Google click", attribution.googleClick ? "Yes" : "No"],
    ["Landing page", attribution.landingPage],
    ["Referrer", attribution.referrer],
    [
      "Captured",
      attribution.capturedAt
        ? new Date(attribution.capturedAt).toLocaleString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })
        : undefined,
    ],
  ];

  return (
    <OrderPanel title="Source">
      <dl className="space-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline gap-4">
            <dt className="text-muted-foreground/80 w-28 shrink-0 text-xs font-semibold tracking-widest uppercase">
              {label}
            </dt>
            <dd className="text-foreground min-w-0 text-sm break-words">
              {value ?? <span className="text-muted-foreground/60">—</span>}
            </dd>
          </div>
        ))}
      </dl>
    </OrderPanel>
  );
}
