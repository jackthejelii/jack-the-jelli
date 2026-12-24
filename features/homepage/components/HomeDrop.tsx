import AppLink from "@/components/layout/AppLink";
import PopoutImage from "@/features/products/components/PopoutImage";
import ProductImage from "@/features/products/components/ProductImage";
import { PREORDER_DISCOUNT_PERCENT } from "@/features/checkout/lib/preorder";
import { formatTaka } from "@/features/products/lib/format";
import { productAlt } from "@/features/products/lib/product-text";
import {
  getCatalogue,
  getFeaturedProducts,
} from "@/features/products/lib/products";
import styles from "@/features/homepage/homepage.module.css";

/**
 * Real products from the live catalogue, read through the same query helpers
 * the storefront uses (read-only). Featured pieces first; if nothing is
 * flagged, the newest published pieces instead.
 */
export default async function HomeDrop() {
  let products = await getFeaturedProducts(8);
  if (products.length === 0) {
    products = (await getCatalogue()).slice(0, 8);
  }

  if (products.length === 0) {
    return (
      <p className={`${styles.label} py-16 text-center text-white/50`}>
        No published pieces yet.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
      {products.map((product) => {
        const shown = product.variants.find((v) => v.thumbnail);
        const thumb = shown?.thumbnail ?? null;
        const soldOut = product.variants.every((v) => v.stock <= 0);
        return (
          <li key={product.id}>
            <AppLink
              href={`/collection/${product.slug}`}
              className={styles.card}
              data-popout-host=""
            >
              <div className={styles.cardImage}>
                {thumb && (
                  <PopoutImage>
                    <ProductImage
                      src={thumb}
                      alt={productAlt(product, shown?.color)}
                      sizes="(max-width: 1024px) 50vw, 25vw"
                      className="object-contain"
                    />
                  </PopoutImage>
                )}
                {soldOut && (
                  <span
                    className={`${styles.label} absolute top-2.5 right-2.5 bg-black px-1.5 py-0.5 text-white`}
                  >
                    {product.preordersEnabled
                      ? `Pre-order ${PREORDER_DISCOUNT_PERCENT}% off`
                      : "Sold out"}
                  </span>
                )}
              </div>
              <div className="flex items-end justify-between gap-3 p-3 md:p-4">
                <div className="min-w-0">
                  <p className={`${styles.label} text-white/45`}>
                    {product.category}
                  </p>
                  <p className="mt-1 text-[14px] leading-tight font-semibold tracking-tight uppercase">
                    {product.name}
                  </p>
                </div>
                <p className="shrink-0 text-[13px] tabular-nums">
                  {formatTaka(product.price)}
                </p>
              </div>
            </AppLink>
          </li>
        );
      })}
    </ul>
  );
}

export function HomeDropSkeleton() {
  return (
    <ul className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <li
          key={i}
          className={`${styles.skeleton} aspect-[1/1.25] rounded-[10px]`}
        />
      ))}
    </ul>
  );
}
