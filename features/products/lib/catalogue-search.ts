// Searching, filtering and sorting the collection. Pure and client-safe: the
// server's first render, the live grid and the suggestions panel all run this,
// so "See all 7 results" can never land on a grid showing 3.

import { familiesForWord, hexFamilies, type ColorFamily } from "@/lib/color";
import { escapeRegex, slugify } from "@/lib/slug";
import type { CategoryFilterOption } from "@/features/products/lib/categories";
import {
  CATEGORY_SUGGESTION_LIMIT,
  SEARCH_MAX_LENGTH,
  SEARCH_MIN_CHARS,
  SUGGESTION_LIMIT,
  searchTokens,
  type SortOption,
} from "@/features/products/lib/constants";
import type {
  CatalogueProduct,
  SuggestionsResult,
} from "@/features/products/lib/types";

/**
 * The pieces in one category, or all of them without a slug. An unknown slug
 * matches nothing, rather than silently showing everything.
 */
export function inCategory(
  products: CatalogueProduct[],
  slug: string | undefined,
): CatalogueProduct[] {
  const wanted = slug?.trim().toLowerCase();
  if (!wanted) return products;
  return products.filter((product) => product.categorySlug === wanted);
}

/** `products` must arrive newest first, which is how getCatalogue reads them. */
export function sortProducts(
  products: CatalogueProduct[],
  sort: SortOption,
): CatalogueProduct[] {
  if (sort === "newest") return products;
  const direction = sort === "price-asc" ? 1 : -1;
  // The id breaks ties, so equal prices keep one order everywhere.
  return [...products].sort(
    (a, b) => (a.price - b.price) * direction || (a.id < b.id ? -1 : 1),
  );
}

/**
 * What "searching the collection" means.
 *
 * 1. **Words match independently.** Every word must match something, but not
 *    the same something and not in the typed order, so "croc flame" finds
 *    "Flame Bifold — Croc". The whole query as one phrase also counts.
 * 2. **A word can match a colourway's name.**
 * 3. **A word can match a colour the catalogue has no word for.** Colourways
 *    are named editorially (Citron, Oxblood) and shoppers type "yellow" or
 *    "red". `familiesForWord` and `hexFamilies` put both in one vocabulary, so
 *    nobody maintains a synonym list. The name still counts too: a two-tone
 *    colourway stores a single hex, so only the name covers its other half.
 */
function matchSearch(search: string, allCategories: CategoryFilterOption[]) {
  // Already stemmed, so nothing here needs to know about plurals.
  const tokens = searchTokens(search);
  // Escaped so a stray "(" in the search box can't throw a regex error.
  const toPattern = (text: string) => new RegExp(escapeRegex(text), "i");
  const phrase = toPattern(search);
  const colorFamilies: ColorFamily[] = [];

  const matchers = (tokens.length ? tokens : [search]).map((token) => {
    const pattern = toPattern(token);
    // The slug is the only normalised copy of the name, so it is what answers
    // for accents ("café" is "cafe") and punctuation nobody types.
    const slugToken = slugify(token);
    // Per word, not per phrase: no category is called "black wallet", so
    // "wallet" has to be able to match one on its own.
    const categorySlugs = allCategories
      .filter((category) => pattern.test(category.name))
      .map((category) => category.slug);
    const families = familiesForWord(token);
    // Named even when nothing is stocked in it, so the empty state can say
    // "no pieces in yellow".
    for (const family of families) {
      if (!colorFamilies.includes(family)) colorFamilies.push(family);
    }

    return (product: CatalogueProduct) =>
      pattern.test(product.name) ||
      (slugToken !== "" && product.slug.includes(slugToken)) ||
      (product.categorySlug !== undefined &&
        categorySlugs.includes(product.categorySlug)) ||
      pattern.test(product.description ?? "") ||
      pattern.test(product.keywords ?? "") ||
      product.variants.some(
        (variant) =>
          pattern.test(variant.color) ||
          (families.length > 0 &&
            hexFamilies(variant.hex).some((family) =>
              families.includes(family),
            )),
      );
  });

  const slugPhrase = slugify(search);
  const matchesPhrase = (product: CatalogueProduct) =>
    phrase.test(product.name) ||
    phrase.test(product.description ?? "") ||
    (slugPhrase !== "" && product.slug.includes(slugPhrase)) ||
    product.variants.some((variant) => phrase.test(variant.color));

  // The shortcut rows the panel offers. The phrase is the better answer when
  // it hits one ("flame wallet" means that category, not both); the words are
  // what keep a shortcut on screen for "black wallet".
  const phraseCategories = allCategories.filter((category) =>
    phrase.test(category.name),
  );
  const categories = phraseCategories.length
    ? phraseCategories
    : allCategories.filter((category) =>
        tokens.some((token) => toPattern(token).test(category.name)),
      );

  return {
    tokens,
    categories,
    colorFamilies,
    matches: (product: CatalogueProduct) =>
      matchers.every((matches) => matches(product)) ||
      (tokens.length > 1 && matchesPhrase(product)),
  };
}

/** The pieces a query finds, in the order given. No query finds them all. */
export function searchCatalogue(
  products: CatalogueProduct[],
  categories: CategoryFilterOption[],
  q: string | undefined,
): CatalogueProduct[] {
  const search = q?.trim();
  if (!search) return products;
  return products.filter(matchSearch(search, categories).matches);
}

/**
 * The predictive panel's rows. `products` is already scoped to the grid's
 * category, so `total` is the number the shopper lands on after submitting.
 * The category rows are not scoped: they switch the filter rather than sit
 * inside it, so they are the way out when the active category has no match.
 */
export function getSuggestions(
  products: CatalogueProduct[],
  allCategories: CategoryFilterOption[],
  q: string,
): SuggestionsResult {
  const search = q.slice(0, SEARCH_MAX_LENGTH).trim();
  if (search.length < SEARCH_MIN_CHARS) {
    return {
      q: search,
      products: [],
      categories: [],
      total: 0,
      colorFamilies: [],
    };
  }

  const { tokens, categories, colorFamilies, matches } = matchSearch(
    search,
    allCategories,
  );
  const found = products.filter(matches);

  return {
    q: search,
    products: found.slice(0, SUGGESTION_LIMIT).map((product) => ({
      slug: product.slug,
      name: product.name,
      price: product.price,
      thumbnail: product.variants[0]?.thumbnail,
      matchedColor: matchedColorFor(product, tokens, colorFamilies),
    })),
    categories: categories.slice(0, CATEGORY_SUGGESTION_LIMIT),
    total: found.length,
    colorFamilies,
  };
}

/**
 * Which colourway made this row a match, if a colourway is what did it.
 *
 * A shopper who types "yellow" and is handed "Flame Bifold — Croc" can't tell
 * a good result from a broken search until the swatch explains it. Name before
 * hex, because the more specific reason is the better explanation: "citron"
 * should show Citron, not whichever yellow sits first.
 */
function matchedColorFor(
  product: CatalogueProduct,
  tokens: string[],
  colorFamilies: ColorFamily[],
): { color: string; hex: string } | undefined {
  for (const token of tokens) {
    const pattern = new RegExp(escapeRegex(token), "i");
    const named = product.variants.find((variant) =>
      pattern.test(variant.color),
    );
    if (named) return { color: named.color, hex: named.hex };
  }

  const byFamily = product.variants.find((variant) =>
    hexFamilies(variant.hex).some((family) => colorFamilies.includes(family)),
  );
  return byFamily && { color: byFamily.color, hex: byFamily.hex };
}
