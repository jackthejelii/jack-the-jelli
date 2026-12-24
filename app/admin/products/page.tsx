import { connection } from "next/server";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import ProductTable from "@/features/admin/components/ProductTable";
import { STALE_SHOP_WARNING } from "@/features/admin/lib/form-state";
import { getProducts } from "@/features/admin/lib/products";
import { getSettings } from "@/lib/settings";

// TODO: Add a loading state for when the products are being fetched.
// TODO: Make the table scrollable.

export default async function AdminInventory({
  searchParams,
}: {
  searchParams: Promise<{ stale?: string }>;
}) {
  // Request-time, so the list is always read live. The filters in the URL are
  // applied by ProductTable, on the server render as well as in the browser.
  await connection();

  // Set by a product save that couldn't refresh the shop's cached pages.
  const { stale } = await searchParams;

  const [products, { lowStockThreshold, ordersPerPage }] = await Promise.all([
    getProducts(),
    getSettings(),
  ]);

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="flex flex-col gap-3">
          <h1 className="font-heading text-3xl tracking-widest">
            Inventory Catalog
          </h1>
        </div>
        <Button
          asChild
          variant="default"
          className="rounded-none px-8 py-6 text-sm tracking-widest uppercase"
        >
          <Link href="/admin/products/new" prefetch={false}>
            <Plus className="size-4" />
            Add Item
          </Link>
        </Button>
      </header>

      {stale && (
        <p
          role="status"
          className="border-destructive/40 bg-destructive/10 text-destructive border px-5 py-4 text-sm"
        >
          {STALE_SHOP_WARNING}
        </p>
      )}

      <ProductTable
        products={products}
        lowStockThreshold={lowStockThreshold}
        pageSize={ordersPerPage}
      />
    </div>
  );
}
