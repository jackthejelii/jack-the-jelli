import { cacheLife, cacheTag } from "next/cache";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CollectionGrid from "@/features/products/components/CollectionGrid";
import CollectionHero from "@/features/products/components/CollectionHero";
import { getCategoryFilterOptions } from "@/features/products/lib/categories";
import {
  categoryCopy,
  categoryPath,
} from "@/features/products/lib/category-pages";
import {
  CATALOGUE_TAG,
  CATEGORIES_TAG,
  DEFAULT_SORT,
} from "@/features/products/lib/constants";
import { getPublicProducts } from "@/features/products/lib/products";
import JsonLd from "@/features/seo/components/JsonLd";
import { breadcrumbSchema } from "@/features/seo/lib/structured-data";

export async function generateStaticParams() {
  const categories = await getCategoryFilterOptions();
  // Cache Components rejects an empty list; the placeholder just 404s.
  if (categories.length === 0) return [{ slug: "__no_categories__" }];
  return categories.map(({ slug }) => ({ slug }));
}

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

async function findCategory(slug: string) {
  const categories = await getCategoryFilterOptions();
  return {
    categories,
    category: categories.find((c) => c.slug === slug),
  };
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { category } = await findCategory(slug);

  if (!category) return { title: "Category not found" };

  const { title, description } = categoryCopy(category.slug, category.name);
  return {
    title,
    description,
    alternates: { canonical: categoryPath(category.slug) },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  "use cache";
  // CATALOGUE_TAG is expired by every product and settings write and by
  // sold-out changes; CATEGORIES_TAG by category writes.
  cacheTag(CATALOGUE_TAG, CATEGORIES_TAG);
  cacheLife("days");

  const { slug } = await params;
  // Checked first, so an unknown slug never queries products.
  const { categories, category } = await findCategory(slug);
  if (!category) notFound();

  const { heading, intro } = categoryCopy(category.slug, category.name);
  const { products, total, totalPages } = await getPublicProducts({
    categorySlug: category.slug,
  });

  return (
    <>
      <JsonLd
        schema={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "The Collections", path: "/collection" },
          { name: heading, path: categoryPath(category.slug) },
        ])}
      />
      <CollectionHero
        categoryName={heading}
        total={total}
        intro={intro}
        showBackLink
      />
      <CollectionGrid
        key={category.slug}
        products={products}
        categories={categories}
        total={total}
        totalPages={totalPages}
        query={{ category: category.slug, sort: DEFAULT_SORT }}
      />
    </>
  );
}
