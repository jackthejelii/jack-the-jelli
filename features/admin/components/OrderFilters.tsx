"use client";

import { Search } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ADMIN_SETTABLE_STATUSES } from "@/features/orders/lib/order-status";
import { useListFilters } from "@/features/admin/hooks/useListFilters";
import type { AdminSettableStatus } from "@/features/admin/lib/types";

/**
 * Search and status filtering live in the URL, so the orders page stays a
 * Server Component and Mongo does the work — the same arrangement as
 * ProductFilters. Every change resets to page 1, or you can land on page 4 of
 * a two-page result.
 *
 * The status options are the real state machine, not the invented "Action
 * Required / In Transit / Archived" set the mock carried.
 */
export default function OrderFilters({
  counts,
}: {
  counts: Record<AdminSettableStatus | "all", number>;
}) {
  const { search, changeSearch, submitSearch, filter, setFilter, isPending } =
    useListFilters("status");

  return (
    <div
      className="flex flex-col gap-4 sm:flex-row sm:items-center"
      data-pending={isPending || undefined}
    >
      <form role="search" className="flex-1" onSubmit={submitSearch}>
        <Field className="border-primary border-b p-2" orientation="horizontal">
          <Input
            className="focus-visible:border-input focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
            value={search}
            placeholder="Enter to search order no., name or phone…"
            aria-label="Search orders"
            onChange={(event) => changeSearch(event.target.value)}
          />
          <button type="submit" aria-label="Search" className="cursor-pointer">
            <Search />
          </button>
        </Field>
      </form>

      <Field className="border-primary w-48 border-b p-2">
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger aria-label="Filter by order status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">
                All Orders
                {counts.all > 0 && (
                  <span className="text-muted-foreground">({counts.all})</span>
                )}
              </SelectItem>
              {ADMIN_SETTABLE_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {status}
                  {counts[status] > 0 && (
                    <span className="text-muted-foreground">
                      ({counts[status]})
                    </span>
                  )}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
}
