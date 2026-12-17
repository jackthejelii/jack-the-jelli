import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import CopyCodeButton from "@/features/admin/components/coupons/CopyCodeButton";
import CouponActiveSwitch from "@/features/admin/components/coupons/CouponActiveSwitch";
import CouponFormDialog from "@/features/admin/components/coupons/CouponFormDialog";
import DeleteCouponDialog from "@/features/admin/components/coupons/DeleteCouponDialog";
import {
  formatExpiry,
  type AdminCouponDTO,
  type CouponState,
} from "@/features/admin/lib/coupon-schema";
import { cn } from "@/lib/utils";

const TABLE_HEADERS = [
  "Code",
  "Percent",
  "Uses",
  "Last day",
  "State",
  "On / off",
  "Actions",
] as const;

const STATE_CLASS: Record<CouponState, string> = {
  Active: "border-border bg-accent text-foreground",
  Off: "border-border border-dashed bg-muted text-muted-foreground",
  Expired: "border-destructive/30 bg-destructive/20 text-destructive",
  "Used up": "border-muted-foreground/30 bg-muted text-muted-foreground",
};

export default function CouponTable({
  coupons,
}: {
  coupons: AdminCouponDTO[];
}) {
  return (
    <div className="border-border bg-card flex-1 overflow-x-auto border transition-shadow duration-500 hover:shadow-[0px_12px_32px_rgba(26,26,26,0.04)]">
      <Table className="min-w-3xl">
        <TableHeader>
          <TableRow>
            {TABLE_HEADERS.map((header) => (
              <TableHead key={header}>{header.toUpperCase()}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="text-base">
          {coupons.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={TABLE_HEADERS.length}
                className="text-muted-foreground py-16 text-center text-sm whitespace-normal"
              >
                No coupons yet. Create one, then give the code to customers to
                type at checkout.
              </TableCell>
            </TableRow>
          )}

          {coupons.map((coupon) => (
            <TableRow key={coupon.id} className="hover:bg-muted">
              <TableCell className="py-6">
                <div className="flex items-center gap-1">
                  <span className="text-foreground font-mono">
                    {coupon.code}
                  </span>
                  <CopyCodeButton code={coupon.code} />
                </div>
              </TableCell>
              <TableCell className="text-foreground py-6 tabular-nums">
                {coupon.percent}%
              </TableCell>
              <TableCell className="text-foreground py-6 tabular-nums">
                {coupon.maxUses === null
                  ? coupon.uses
                  : `${coupon.uses} / ${coupon.maxUses}`}
              </TableCell>
              <TableCell className="text-muted-foreground py-6 text-sm">
                {coupon.expiresAt
                  ? formatExpiry(coupon.expiresAt)
                  : "No expiry"}
              </TableCell>
              <TableCell className="py-6">
                <span
                  className={cn(
                    "inline-block border px-3 py-1 text-[12px] leading-none font-semibold tracking-widest uppercase",
                    STATE_CLASS[coupon.state],
                  )}
                >
                  {coupon.state}
                </span>
              </TableCell>
              <TableCell className="py-6">
                <CouponActiveSwitch
                  id={coupon.id}
                  code={coupon.code}
                  active={coupon.active}
                />
              </TableCell>
              <TableCell className="py-6">
                <div className="flex items-center gap-1">
                  <CouponFormDialog coupon={coupon} />
                  <DeleteCouponDialog id={coupon.id} code={coupon.code} />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
