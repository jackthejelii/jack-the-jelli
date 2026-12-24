import { connection } from "next/server";

import PreorderList from "@/features/admin/components/PreorderList";
import { getOpenPreorders } from "@/features/admin/lib/preorders";

/** Open pre-orders by product and colour. Read live, like /admin/logistics. */
export default async function AdminPreordersPage() {
  await connection();

  const groups = await getOpenPreorders();

  return (
    <div className="flex flex-col gap-12">
      <header>
        <h1 className="font-heading text-3xl tracking-widest">Pre-orders</h1>
        <p className="text-muted-foreground mt-1 max-w-prose text-sm">
          Pieces customers are waiting for, most first. An order leaves this
          list when it is shipped or cancelled.
        </p>
      </header>

      <PreorderList groups={groups} />
    </div>
  );
}
