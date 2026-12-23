import Link from "next/link";
import ChromeField from "@/features/homepage/components/ChromeField";
import styles from "@/features/products/products.module.css";

/**
 * The collection's header: a short liquid-chrome band in the homepage's
 * language. Kept to ~300px on desktop so the first row of products is still
 * above the fold — this is the page people come to browse, not a poster.
 *
 * Mount-animated rather than observer-driven (Reveal): it is the first
 * viewport, and content there must never wait on hydration to be visible.
 */
export default function CollectionHero({
  categoryName,
  total,
  intro = "Every piece we make, in one place. Handmade in Bangladesh, cash on delivery anywhere in the country.",
  showBackLink = false,
}: {
  /** Display name of the applied category filter, if any. */
  categoryName?: string;
  /** Pieces matching the current filters. */
  total: number;
  intro?: string;
  /** A visible way back to /collection, for the category pages. */
  showBackLink?: boolean;
}) {
  return (
    <section className="px-2 pt-28 md:px-3">
      <div className="chrome-frame flex min-h-[230px] flex-col justify-end p-4 md:min-h-[300px] md:p-6">
        <ChromeField className="absolute inset-0" seed={0.61} />
        <div className={styles.shade} />
        <div className="chrome-grain" />

        <div className="animate-in fade-in slide-in-from-bottom-4 fill-mode-both ease-editorial relative z-10 flex flex-col gap-5 duration-(--motion-reveal) md:flex-row md:items-end md:justify-between md:gap-10">
          {/* Sized against its own column (cqi), not the viewport: the copy
              block beside it eats a fixed width, and "COLLECTIONS" is one
              long word that would otherwise break mid-word. */}
          <div className="@container min-w-0 flex-1">
            {showBackLink && (
              <Link
                href="/collection"
                className="chrome-label mb-3 inline-block text-white/75 underline-offset-4 hover:text-white hover:underline"
              >
                ← The Collections
              </Link>
            )}
            <h1 className="chrome-display text-[clamp(1.85rem,9.5cqi,6.5rem)]">
              {categoryName ?? "The Collections"}
            </h1>
          </div>

          <div className="shrink-0 md:max-w-xs md:text-right">
            <p className="chrome-label text-white">
              {total} {total === 1 ? "piece" : "pieces"}
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-white/75">
              {intro}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
