import { connection } from "next/server";

import CouponFormDialog from "@/features/admin/components/coupons/CouponFormDialog";
import CouponTable from "@/features/admin/components/coupons/CouponTable";
import { getAdminCoupons } from "@/features/admin/lib/coupons";

/**
 * Discount codes.
 *
 * Read uncached, so the use counts are right now's. Nothing else here is
 * request-time, hence connection(): without it Cache Components would try to
 * prerender the page and fail on the clock read (see /admin/logistics).
 */
export default async function AdminCouponsPage() {
  await connection();

  const coupons = await getAdminCoupons();

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-3xl tracking-widest">Coupons</h1>
          <p className="text-muted-foreground mt-1 max-w-prose text-sm">
            Codes customers type at checkout. Discounts never add up: if the
            member discount is as big or bigger, it applies instead and the
            coupon isn&apos;t used.
          </p>
        </div>
        <CouponFormDialog />
      </header>

      <CouponTable coupons={coupons} />
    </div>
  );
}
