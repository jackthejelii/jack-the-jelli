import Image from "next/image";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PromisedBy from "@/features/admin/components/PromisedBy";
import type { PreorderGroup } from "@/features/admin/lib/preorders";
import { formatBdPhone } from "@/features/orders/lib/phone";
import { formatOrderDate } from "@/lib/datetime";

/**
 * One row per product and colour. Each is a native disclosure, so opening one
 * needs no client code and no second request.
 */
export default function PreorderList({ groups }: { groups: PreorderGroup[] }) {
  if (groups.length === 0) {
    return (
      <div className="border-border text-muted-foreground border p-12 text-center text-sm">
        No open pre-orders. They appear here until they are shipped or
        cancelled.
      </div>
    );
  }

  return (
    <div className="border-border bg-card divide-border divide-y border">
      {groups.map((group) => (
        <details key={group.variantId} className="group">
          <summary className="hover:bg-muted focus-visible:ring-ring/50 flex cursor-pointer list-none items-center gap-4 px-5 py-4 outline-none focus-visible:ring-3 focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
            <span className="bg-muted relative block size-14 shrink-0">
              {group.thumbnail && (
                <Image
                  src={group.thumbnail}
                  alt=""
                  fill
                  sizes="56px"
                  className="object-contain"
                />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-heading text-foreground block text-lg">
                {group.name}
              </span>
              <span className="text-muted-foreground block text-sm">
                {group.color}
              </span>
            </span>
            <span className="text-right">
              <span className="font-heading text-foreground block text-2xl tabular-nums">
                {group.units}
              </span>
              <span className="text-muted-foreground block text-xs">
                {group.units === 1 ? "unit" : "units"} open
              </span>
            </span>
            <ChevronDown
              className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <div className="border-border overflow-x-auto border-t">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead>Ordered</TableHead>
                  <TableHead>Promised by</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {group.orders.map((order) => (
                  <TableRow key={order.orderNumber}>
                    <TableCell className="pl-5">
                      <Link
                        href={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                        // No per-row background prefetch; see AdminSidebar.
                        prefetch={false}
                        className="hover:text-primary underline-offset-4 hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell>{order.customerName}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatBdPhone(order.customerPhone)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {order.qty}
                    </TableCell>
                    <TableCell>
                      {formatOrderDate(order.placedAt, { month: "short" })}
                    </TableCell>
                    <TableCell>
                      <PromisedBy preorder={order.preorder} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </details>
      ))}
    </div>
  );
}
