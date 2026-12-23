/**
 * The words that name a piece to someone who has not seen it: the search
 * title, the search description and the photo descriptions. Built from fields
 * the product already has, so there is nothing extra to fill in.
 *
 * No server imports: client components use these for alt text.
 */

interface NamedPiece {
  name: string;
  category: string;
}

const isFlame = (category: string) => /\bflame\b/i.test(category);

/**
 * "Crimson Spill Red & White Flame Wallet". The layout adds the brand suffix.
 * The colour is left out when there are several, since none of them is *the*
 * colour of the page, and when the name already ends with it ("Caution Yellow").
 */
export function productTitle(
  piece: NamedPiece & { variants: { color: string }[] },
): string {
  const only = piece.variants.length === 1 ? piece.variants[0]!.color : "";
  const color = piece.name.toLowerCase().endsWith(only.toLowerCase())
    ? ""
    : only.replace(/ and /gi, " & ");
  const type = isFlame(piece.category) ? "Flame Wallet" : "Faux Leather Wallet";
  return [piece.name, color, type].filter(Boolean).join(" ");
}

/** The first paragraph of the description, on one line. */
export function productSummary(description?: string): string | undefined {
  const first = description?.trim().split(/\r?\n\s*\r?\n/)[0];
  return first?.replace(/\s+/g, " ").trim() || undefined;
}

/** "Frost Drift flame wallet in white and blue". */
export function productAlt(piece: NamedPiece, color?: string): string {
  const type = isFlame(piece.category) ? "flame wallet" : "wallet";
  return `${piece.name} ${type}${color ? ` in ${color.toLowerCase()}` : ""}`;
}
