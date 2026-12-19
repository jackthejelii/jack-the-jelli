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

const EMPTY_MESSAGE =
  "No coupons yet. Create one, then give the code to customers to type at checkout.";

function usesLabel(coupon: AdminCouponDTO) {
  return coupon.maxUses === null
    ? coupon.uses
    : `${coupon.uses} / ${coupon.maxUses}`;
}

function lastDayLabel(coupon: AdminCouponDTO) {
  return coupon.expiresAt ? formatExpiry(coupon.expiresAt) : "No expiry";
}

function StateBadge({ state }: { state: CouponState }) {
  return (
    <span
      className={cn(
        "inline-block border px-3 py-1 text-[12px] leading-none font-semibold tracking-widest uppercase",
        STATE_CLASS[state],
      )}
    >
      {state}
    </span>
  );
}

export default function CouponTable({
  coupons,
}: {
  coupons: AdminCouponDTO[];
}) {
  return (
    <>
      <CouponCards coupons={coupons} />
      <CouponDesktopTable coupons={coupons} />
    </>
  );
}

/** Below `sm` a seven-column table would scroll sideways past the switch. */
function CouponCards({ coupons }: { coupons: AdminCouponDTO[] }) {
  if (coupons.length === 0) {
    return (
      <p className="border-border bg-card text-muted-foreground border px-4 py-12 text-center text-sm sm:hidden">
        {EMPTY_MESSAGE}
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3 sm:hidden">
      {coupons.map((coupon) => (
        <li
          key={coupon.id}
          className="border-border bg-card flex flex-col gap-4 border p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1">
              <span className="text-foreground font-mono break-all">
                {coupon.code}
              </span>
              <CopyCodeButton code={coupon.code} />
            </div>
            <StateBadge state={coupon.state} />
          </div>

          <dl className="grid grid-cols-3 gap-2 text-sm">
            <div>
              <dt className="text-muted-foreground text-xs tracking-widest uppercase">
                Percent
              </dt>
              <dd className="text-foreground tabular-nums">
                {coupon.percent}%
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs tracking-widest uppercase">
                Uses
              </dt>
              <dd className="text-foreground tabular-nums">
                {usesLabel(coupon)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs tracking-widest uppercase">
                Last day
              </dt>
              <dd className="text-muted-foreground">{lastDayLabel(coupon)}</dd>
            </div>
          </dl>

          <div className="border-border flex items-center justify-between border-t pt-3">
            <CouponActiveSwitch
              id={coupon.id}
              code={coupon.code}
              active={coupon.active}
            />
            <div className="flex items-center gap-1">
              <CouponFormDialog coupon={coupon} />
              <DeleteCouponDialog
                id={coupon.id}
                code={coupon.code}
                used={coupon.codeLocked}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function CouponDesktopTable({ coupons }: { coupons: AdminCouponDTO[] }) {
  return (
    <div className="border-border bg-card hidden flex-1 overflow-x-auto border transition-shadow duration-500 hover:shadow-[0px_12px_32px_rgba(26,26,26,0.04)] sm:block">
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
                {EMPTY_MESSAGE}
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
                {usesLabel(coupon)}
              </TableCell>
              <TableCell className="text-muted-foreground py-6 text-sm">
                {lastDayLabel(coupon)}
              </TableCell>
              <TableCell className="py-6">
                <StateBadge state={coupon.state} />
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
                  <DeleteCouponDialog
                    id={coupon.id}
                    code={coupon.code}
                    used={coupon.codeLocked}
                  />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
