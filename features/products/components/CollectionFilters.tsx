"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import CollectionSearch from "@/features/products/components/CollectionSearch";
import type { CategoryFilterOption } from "@/features/products/lib/categories";
import {
  SORT_OPTIONS,
  toSortOption,
  type SortOption,
} from "@/features/products/lib/constants";

const sortLabels: Record<SortOption, string> = {
  newest: "Newest",
  "price-asc": "Price: Low to High",
  "price-desc": "Price: High to Low",
};

// Square bordered boxes with the 10px tracked label inside, sized to match
// the search box beside them. `data-[size=default]:h-11` because shadcn's own
// data-size height outranks a bare h-11.
const filterTriggerClasses =
  "chrome-label h-11 w-full gap-3 rounded-none border-border bg-transparent px-3 text-foreground transition-colors duration-300 hover:border-foreground focus-visible:border-foreground focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[size=default]:h-11 data-[state=open]:border-foreground sm:w-52 dark:bg-transparent dark:hover:bg-transparent [&_svg]:text-foreground";

const filterContentClasses =
  "rounded-none border border-border bg-popover shadow-none ring-0";

const filterItemClasses =
  "chrome-label rounded-none py-2.5 pl-2.5 focus:bg-white/10";

/**
 * Filtering lives in the URL so the page can stay a Server Component and do
 * the work in Mongo. The URL is still only written on submit or on picking a
 * suggestion — never per keystroke; CollectionSearch's predictive panel is a
 * read that leaves the address bar alone.
 */
export default function CollectionFilters({
  categories,
}: {
  categories: CategoryFilterOption[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Both params are hand-editable, so neither is trusted: an unknown value
  // falls back to the same default the server picked, instead of leaving the
  // trigger showing a blank label for a filter that isn't actually applied.
  const categoryParam = searchParams.get("category");
  const category = categories.some((c) => c.slug === categoryParam)
    ? (categoryParam as string)
    : "all";
  const sort = toSortOption(searchParams.get("sort"));

  const setParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all" || !value) params.delete(key);
    else params.set(key, value);
    startTransition(() => router.replace(`?${params.toString()}`));
  };

  const activeCategoryName = categories.find((c) => c.slug === category)?.name;

  return (
    <div
      className="grid grid-cols-2 items-end gap-x-2 gap-y-5 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-3"
      data-pending={isPending || undefined}
    >
      {/* Each control sits under its own short rule and tracked label, the
          homepage's nav-column treatment. */}
      <div className="chrome-rule col-span-2 min-w-0 sm:col-span-1">
        <p className="chrome-label text-white/55">Search</p>
        <div className="mt-2">
          <CollectionSearch onSearch={(value) => setParam("q", value)} />
        </div>
      </div>

      <div className="chrome-rule min-w-0">
        <p className="chrome-label text-white/55">Category</p>
        <Select
          value={category}
          onValueChange={(value) => setParam("category", value)}
        >
          <SelectTrigger
            className={`${filterTriggerClasses} mt-2`}
            aria-label="Filter by category"
          >
            <span className="truncate">
              {activeCategoryName ?? "All categories"}
            </span>
          </SelectTrigger>
          <SelectContent
            position="popper"
            align="start"
            sideOffset={4}
            className={filterContentClasses}
          >
            <SelectItem value="all" className={filterItemClasses}>
              All categories
            </SelectItem>
            {categories.map((c) => (
              <SelectItem
                key={c.slug}
                value={c.slug}
                className={filterItemClasses}
              >
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="chrome-rule min-w-0">
        <p className="chrome-label text-white/55">Sort</p>
        <Select value={sort} onValueChange={(value) => setParam("sort", value)}>
          <SelectTrigger
            className={`${filterTriggerClasses} mt-2`}
            aria-label="Sort products"
          >
            <span className="truncate">{sortLabels[sort]}</span>
          </SelectTrigger>
          <SelectContent
            position="popper"
            align="start"
            sideOffset={4}
            className={filterContentClasses}
          >
            {SORT_OPTIONS.map((option) => (
              <SelectItem
                key={option}
                value={option}
                className={filterItemClasses}
              >
                {sortLabels[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
