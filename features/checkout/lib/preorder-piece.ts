import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Product, type IProductVariant } from "@/models";

// Server-only: pulls in Mongoose.

/** The colourway a pre-order checkout is for. Plain data, for the browser. */
export interface PreorderPiece {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  color: string;
  hex: string;
  /** Full price in whole taka, before the pre-order discount. */
  price: number;
  thumbnail?: string;
  stock: number;
  preordersEnabled: boolean;
}

/**
 * Read live, never cached: whether this page offers a pre-order at all depends
 * on the stock being zero right now. placeOrder asks again.
 */
export async function getPreorderPiece(
  variantId: string,
): Promise<PreorderPiece | null> {
  if (!/^[0-9a-fA-F]{24}$/.test(variantId)) return null;

  await connectDB();

  const product = await Product.findOne({
    status: "Published",
    "variants._id": new Types.ObjectId(variantId),
  })
    .select("name slug price preordersEnabled variants")
    .lean<{
      _id: Types.ObjectId;
      name: string;
      slug: string;
      price: number;
      preordersEnabled?: boolean;
      variants: IProductVariant[];
    } | null>();
  const variant = product?.variants.find(
    (candidate) => String(candidate._id) === variantId.toLowerCase(),
  );
  if (!product || !variant) return null;

  return {
    productId: String(product._id),
    variantId: String(variant._id),
    slug: product.slug,
    name: product.name,
    color: variant.color,
    hex: variant.hex,
    price: product.price,
    thumbnail: variant.images[0]?.url,
    stock: variant.stock,
    preordersEnabled: product.preordersEnabled !== false,
  };
}
