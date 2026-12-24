import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Category, Product, type IProduct } from "@/models";
import type { ProductDTO, ProductListItem } from "@/features/admin/lib/types";

// Server-only: pulls in Mongoose. Everything here returns plain, serializable
// objects because Mongoose docs don't cross the server/client boundary (§6.3).

/** A lean product with its category ref resolved by populate. */
type LeanProduct = Omit<IProduct, "category"> & {
  _id: Types.ObjectId;
  category: { _id: Types.ObjectId; name: string } | null;
};

function toProductDTO(product: LeanProduct): ProductDTO {
  return {
    id: String(product._id),
    name: product.name,
    slug: product.slug,
    categoryId: product.category ? String(product.category._id) : "",
    // A category deleted out from under a product shouldn't crash the table.
    categoryName: product.category?.name ?? "Uncategorised",
    price: product.price,
    description: product.description,
    material: product.material,
    dimensions: product.dimensions,
    status: product.status,
    // Coerced: documents written before the field existed have no value.
    featured: Boolean(product.featured),
    preordersEnabled: product.preordersEnabled !== false,
    variants: (product.variants ?? []).map((variant) => ({
      id: String(variant._id),
      color: variant.color,
      hex: variant.hex,
      sku: variant.sku,
      stock: variant.stock,
      images: (variant.images ?? []).map((image) => ({
        url: image.url,
        publicId: image.publicId,
      })),
    })),
    createdAt: product.createdAt?.toISOString() ?? "",
    updatedAt: product.updatedAt?.toISOString() ?? "",
  };
}

/** Exactly the fields getProducts selects. */
type LeanListProduct = Pick<
  LeanProduct,
  "_id" | "name" | "price" | "status" | "featured" | "category" | "variants"
>;

/**
 * Every product, archived ones included, newest first. ProductTable searches,
 * filters and pages this list in the browser, which is affordable because the
 * catalogue is in the tens. Read live on each call, never cached: the admin
 * has to see their own last edit.
 */
export async function getProducts(): Promise<ProductListItem[]> {
  await connectDB();
  // Referenced so the "Category" model is registered before populate runs.
  void Category;

  const products = await Product.find()
    .select(
      "name price status featured category variants._id variants.color variants.hex variants.sku variants.stock variants.images.url",
    )
    .sort({ createdAt: -1 })
    .populate<{ category: { _id: Types.ObjectId; name: string } | null }>(
      "category",
      "name",
    )
    .lean<LeanListProduct[]>();

  return products.map((product) => ({
    id: String(product._id),
    name: product.name,
    categoryName: product.category?.name ?? "Uncategorised",
    price: product.price,
    status: product.status,
    featured: Boolean(product.featured),
    imageUrl: product.variants?.[0]?.images?.[0]?.url,
    variants: (product.variants ?? []).map((variant) => ({
      id: String(variant._id),
      color: variant.color,
      hex: variant.hex,
      sku: variant.sku,
      stock: variant.stock,
    })),
  }));
}

export async function getProductById(id: string): Promise<ProductDTO | null> {
  if (!Types.ObjectId.isValid(id)) return null;

  await connectDB();
  // Referenced so the "Category" model is registered before populate runs.
  void Category;

  const product = await Product.findById(id)
    .populate<{ category: { _id: Types.ObjectId; name: string } | null }>(
      "category",
      "name",
    )
    .lean<LeanProduct | null>();

  return product ? toProductDTO(product) : null;
}
