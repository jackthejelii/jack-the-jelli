import { cacheLife, cacheTag } from "next/cache";

import { connectDB } from "@/lib/db";
import { Category } from "@/models";
import { CATEGORIES_TAG } from "@/features/products/lib/constants";

/** Addressed by slug, not `_id`: the value ends up in a shareable URL. */
export interface CategoryFilterOption {
  name: string;
  slug: string;
}

/**
 * Complete category list for the collection page's filter dropdown —
 * independent of whatever page/filter of products is currently loaded.
 *
 * Cached: it is read on every /collection render and only changes when an
 * admin edits a category, which invalidates CATEGORIES_TAG. The `days`
 * lifetime is only a backstop for a write made outside the admin.
 */
export async function getCategoryFilterOptions(): Promise<
  CategoryFilterOption[]
> {
  "use cache";
  cacheTag(CATEGORIES_TAG);
  cacheLife("days");

  await connectDB();
  const categories = await Category.find()
    .sort({ name: 1 })
    .select("name slug")
    .lean();

  return categories.map((category) => ({
    name: category.name,
    slug: category.slug,
  }));
}
