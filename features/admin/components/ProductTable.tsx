"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import ArchiveProductButton from "@/features/admin/components/ArchiveProductButton";
import FeaturedChanges from "@/features/admin/components/FeaturedChanges";
import FeaturedRowToggle from "@/features/admin/components/FeaturedRowToggle";
import ProductFilters from "@/features/admin/components/ProductFilters";
import ProductPagination from "@/features/admin/components/ProductPagination";
import StockIndicator from "@/features/admin/components/StockIndicator";
import type {
  ProductListItem,
  ProductStatus,
} from "@/features/admin/lib/types";
import {
  getStockStatus,
  type StockStatus,
} from "@/features/products/lib/stock";
import { totalStock } from "@/features/products/lib/variants";
import { escapeRegex } from "@/lib/slug";

const STOCK_FILTERS: StockStatus[] = ["in-stock", "low-stock", "out-of-stock"];
const STATUS_FILTERS: ProductStatus[] = ["Draft", "Published", "Archived"];

/** Lists already shown once; see the refresh effect below. */
const shownLists = new WeakSet<ProductListItem[]>();
let lastRefresh: { list: ProductListItem[] | null; at: number } = {
  list: null,
  at: 0,
};

/**
 * Writes filters to the address bar without asking the server for anything.
 * An empty value removes the parameter. The state argument stays `null`: the
 * router's patched History API then keeps its own state on the entry and
 * updates useSearchParams. Passing `window.history.state` would skip both.
 */
function writeParams(
  changes: Record<string, string>,
  method: "pushState" | "replaceState" = "replaceState",
) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  window.history[method](
    null,
    "",
    query ? `?${query}` : window.location.pathname,
  );
}

function urlSearch() {
  return new URLSearchParams(window.location.search).get("q") ?? "";
}

/**
 * The inventory table. It gets the whole catalogue and does the searching,
 * filtering and paging here, because each of those used to re-render the page
 * on the Worker and run past its CPU limit. Every filter change resets to
 * page 1, or you can land on page 4 of a two-page result.
 */
export default function ProductTable({
  products,
  lowStockThreshold,
  pageSize,
}: {
  products: ProductListItem[];
  lowStockThreshold: number;
  pageSize: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQ = searchParams.get("q") ?? "";

  // The box owns what is typed, so nothing arriving later can overwrite it.
  // The ref is the `q` this component last wrote or read: any other value in
  // the address bar came from elsewhere (Back, Forward, the sidebar link).
  const [search, setSearch] = useState(urlQ);
  const knownQ = useRef(urlQ);
  useEffect(() => {
    const current = urlSearch();
    if (current === knownQ.current) return;
    knownQ.current = current;
    setSearch(current);
  }, [searchParams]);

  // Coming back with the browser's Back button can restore the old list from
  // memory, even after a product was edited. A list seen before is re-read,
  // once: Back can mount this table twice in a row with the same old list.
  useEffect(() => {
    if (!shownLists.has(products)) {
      shownLists.add(products);
      return;
    }
    const now = Date.now();
    if (lastRefresh.list === products && now - lastRefresh.at < 2000) return;
    lastRefresh = { list: products, at: now };
    router.refresh();
  }, [products, router]);

  function handleSearch(value: string) {
    setSearch(value);
    const q = value.trim();
    if (q === urlSearch()) return;
    knownQ.current = q;
    writeParams({ q, page: "" });
  }

  function handlePage(target: number) {
    // A new history entry, so Back returns to the previous page of the table.
    writeParams({ page: target > 1 ? String(target) : "" }, "pushState");
    window.scrollTo(0, 0);
  }

  // Anything unrecognised in the URL is ignored rather than matching nothing.
  const stockParam = searchParams.get("stock") ?? undefined;
  const statusParam = searchParams.get("status") ?? undefined;
  const stock = STOCK_FILTERS.find((value) => value === stockParam);
  const status = STATUS_FILTERS.find((value) => value === statusParam);

  const pattern = new RegExp(escapeRegex(search.trim()), "i");
  const matches = products.filter(
    (product) =>
      // Archived products only show under the Archived filter.
      (status ? product.status === status : product.status !== "Archived") &&
      // Summed across colourways, and judged by the same rule as the badge.
      (!stock ||
        getStockStatus(totalStock(product.variants), lowStockThreshold) ===
          stock) &&
      (pattern.test(product.name) ||
        product.variants.some((variant) => pattern.test(variant.sku))),
  );

  const total = matches.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const requested = Number.parseInt(searchParams.get("page") ?? "1", 10) || 1;
  const page = Math.min(Math.max(1, requested), totalPages);
  const rows = matches.slice((page - 1) * pageSize, page * pageSize);

  return (
    <>
      <ProductFilters
        search={search}
        stock={stockParam ?? "all"}
        status={statusParam ?? "all"}
        onSearchChange={handleSearch}
        onFilterChange={(key, value) =>
          writeParams({ [key]: value === "all" ? "" : value, page: "" })
        }
      />

      <FeaturedChanges>
        <div className="border-border bg-card flex-1 overflow-hidden border transition-shadow duration-500 hover:shadow-[0px_12px_32px_rgba(26,26,26,0.04)]">
          <Table className="min-w-220">
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock Status</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center">Featured</TableHead>
                <TableHead className="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-base">
              {rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="text-muted-foreground py-16 text-center text-sm"
                  >
                    {!search.trim() && !stock && !status
                      ? "No products yet. Use “Add Item” to create the first one."
                      : "No products match these filters."}
                  </TableCell>
                </TableRow>
              )}

              {rows.map((product) => (
                <TableRow key={product.id} className="hover:bg-muted">
                  <TableCell className="py-8">
                    <div className="flex items-center gap-4">
                      <div className="bg-accent relative size-16 shrink-0 overflow-hidden rounded-none">
                        <Image
                          // The first colourway's first photograph — there is no
                          // product-level image any more.
                          src={product.imageUrl || "/image-placeholder.jpg"}
                          alt={product.name}
                          fill
                          sizes="4rem"
                          className="object-cover"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <span className="font-heading text-foreground text-base">
                          {product.name}
                        </span>
                        {product.variants.length > 1 && (
                          <span className="flex items-center gap-1">
                            {product.variants.map((colorway) => (
                              <span
                                key={colorway.id}
                                title={`${colorway.color} — ${colorway.stock} in stock`}
                                className="border-border size-3 shrink-0 border"
                                style={{ backgroundColor: colorway.hex }}
                              />
                            ))}
                          </span>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-8">
                    {/* One row per product, so a multi-colour piece shows its
                      first SKU and says how many more there are rather than
                      pretending it has only one. */}
                    <span className="text-foreground font-mono text-sm tracking-wide">
                      {product.variants[0]?.sku ?? "—"}
                    </span>
                    {product.variants.length > 1 && (
                      <span className="text-muted-foreground mt-1 block text-xs tracking-widest uppercase">
                        +{product.variants.length - 1} more
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="py-8">
                    <span className="text-foreground text-sm">
                      {product.categoryName}
                    </span>
                  </TableCell>
                  <TableCell className="py-8">
                    <span className="text-foreground text-sm">
                      ৳{" "}
                      {product.price.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </TableCell>
                  <TableCell className="py-8">
                    {/* Summed across colourways — a piece is out of stock only
                      when every colour is. The per-colour counts sit in the
                      swatch tooltips beside the name, and in the editor. */}
                    <StockIndicator
                      count={totalStock(product.variants)}
                      threshold={lowStockThreshold}
                    />
                  </TableCell>
                  <TableCell className="py-8">
                    <span
                      className={
                        product.status === "Published"
                          ? "text-foreground text-xs font-semibold tracking-widest uppercase"
                          : product.status === "Archived"
                            ? "text-muted-foreground/60 border-border border border-dashed px-2 py-1 text-xs font-semibold tracking-widest uppercase line-through"
                            : "text-muted-foreground border-border border px-2 py-1 text-xs font-semibold tracking-widest uppercase"
                      }
                    >
                      {product.status}
                    </span>
                  </TableCell>
                  <TableCell className="py-8">
                    <FeaturedRowToggle
                      productId={product.id}
                      productName={product.name}
                      featured={product.featured}
                    />
                  </TableCell>
                  <TableCell className="py-8">
                    <div className="flex items-center justify-center gap-1">
                      <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${product.name}`}
                        className="text-muted-foreground hover:text-foreground rounded-none"
                      >
                        {/* No background prefetch: a page of rows used to fire one
                            full edit-page render per row at once, and those
                            bursts ran past the Workers Free CPU limit (503s).
                            See AdminSidebar. */}
                        <Link
                          href={`/admin/products/${product.id}`}
                          prefetch={false}
                        >
                          <Pencil className="size-4" />
                        </Link>
                      </Button>
                      <ArchiveProductButton
                        productId={product.id}
                        productName={product.name}
                        status={product.status}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </FeaturedChanges>

      <ProductPagination
        page={page}
        totalPages={totalPages}
        total={total}
        params={{ q: urlQ, stock: stockParam, status: statusParam }}
        onPageChange={handlePage}
      />
    </>
  );
}
