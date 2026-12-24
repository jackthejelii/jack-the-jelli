"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import {
  CATALOGUE_TAG,
  FEATURED_PRODUCTS_TAG,
} from "@/features/products/lib/constants";
import { expireProductPages } from "@/features/products/lib/product-page-cache";
import { requireAdmin } from "@/lib/auth-guard";
import { wasInvalidationRefused } from "@/lib/cache-refusals";
import { CLOUDINARY_UPLOAD_FOLDER, deleteImage } from "@/lib/cloudinary";
import { connectDB } from "@/lib/db";
import { getDuplicateKeyFields } from "@/lib/mongo-errors";
import { Category, Product } from "@/models";
import {
  type AdminFormState,
  collectValues,
  toFieldErrors,
} from "@/features/admin/lib/form-state";
import { withStaleShopWarning } from "@/features/admin/lib/stale-shop";
import {
  createProductSchema,
  OBJECT_ID_PATTERN,
  PRODUCT_VALUE_FIELDS,
  productIdSchema,
  productsFeaturedSchema,
  readProductFormData,
  updateProductSchema,
} from "@/features/admin/lib/product-schema";

/** These saves end in a redirect, so the list page shows the warning instead. */
async function productListUrl(): Promise<string> {
  return (await wasInvalidationRefused())
    ? "/admin/products?stale=1"
    : "/admin/products";
}

/** E11000 on a unique index -> the field the admin can actually fix. */
function duplicateKeyErrors(error: unknown): Record<string, string> | null {
  const fields = getDuplicateKeyFields(error);
  if (fields.length === 0) return null;

  const errors: Record<string, string> = {};
  for (const field of fields) {
    // The unique index moved onto the colourway with the field it guards, so
    // the E11000 now names "variants.sku". Reported under `variants`, which is
    // where the whole colour editor hangs its one error message.
    //
    // "Try again" rather than "fix it": there is no SKU field left to correct,
    // and the second save re-runs the generator hook, which by then can see
    // the code that won the race and takes the next counter. That makes this
    // self-healing without the retry loop generateOrderNumber needs — a race
    // here needs two admins saving lookalike products in the same instant.
    if (field === "variants.sku" || field === "sku") {
      errors.variants =
        "Could not assign a unique SKU. Please try saving again.";
    } else if (field === "slug") {
      // The slug is derived from the name, so surface it on the name input.
      errors.name = "A product with this name already exists";
    } else {
      errors[field] = "That value is already in use";
    }
  }
  return errors;
}

/**
 * Delete the Cloudinary assets a save just detached from a product.
 *
 * Runs only *after* the document is saved: deleting when an image is removed in
 * the UI would destroy the asset even if the admin then abandoned the form,
 * leaving the saved product pointing at a dead URL — strictly worse than an
 * orphan. Never throws for the same reason; the product is already saved, so a
 * failed cleanup must not surface as a failed save.
 */
async function deleteDetachedImages(previous: string[], next: string[]) {
  const kept = new Set(next);
  const detached = previous.filter((publicId) => !kept.has(publicId));
  if (detached.length === 0) return;

  await Promise.allSettled(
    detached.map(async (publicId) => {
      try {
        // Defensive: never pull an asset another product still points at.
        const stillReferenced = await Product.countDocuments({
          "variants.images.publicId": publicId,
        });
        if (stillReferenced > 0) return;

        await deleteImage(publicId);
      } catch (error) {
        console.error(`Could not delete Cloudinary asset ${publicId}`, error);
      }
    }),
  );
}

/**
 * Pre-flight check, run BEFORE any image leaves the browser.
 *
 * Images are uploaded to Cloudinary as part of submitting, so anything that
 * rejects the save afterwards strands them there as orphans. This front-loads
 * every check that doesn't need the images to exist — the shared zod schema
 * plus the two things only the database knows: whether an already-assigned SKU
 * is taken, and whether the category still exists.
 *
 * Not a security boundary; the real actions re-validate. This exists purely so
 * the common failures happen before the upload rather than after.
 */
export async function validateProductDraft(
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  // createProductSchema strips `id`, so this covers the edit form too.
  const parsed = createProductSchema.safeParse(readProductFormData(formData));
  if (!parsed.success) {
    return {
      ok: false,
      errors: toFieldErrors(parsed.error),
      message: "Please correct the highlighted fields.",
    };
  }

  const submittedId = formData.get("id");
  const currentId =
    typeof submittedId === "string" && OBJECT_ID_PATTERN.test(submittedId)
      ? submittedId
      : undefined;

  try {
    await connectDB();

    // Only the colourways that already carry a code. A new product carries
    // none at all — every SKU is minted by the model on save — so this check
    // now fires only for an existing colourway whose SKU somehow landed on
    // another product, and is skipped entirely rather than asking Mongo to
    // match an empty $in.
    const submittedSkus = parsed.data.variants
      .map((variant) => variant.sku)
      .filter((sku): sku is string => Boolean(sku));

    if (submittedSkus.length > 0) {
      const skuTaken = await Product.exists({
        "variants.sku": { $in: submittedSkus },
        ...(currentId ? { _id: { $ne: currentId } } : {}),
      });
      if (skuTaken) {
        return {
          ok: false,
          errors: { variants: "That SKU is already in use by another product" },
          message: "Please correct the highlighted fields.",
        };
      }
    }

    // A form left open while the category was deleted elsewhere.
    const categoryExists = await Category.exists({ _id: parsed.data.category });
    if (!categoryExists) {
      return {
        ok: false,
        errors: { category: "That category no longer exists" },
        message: "Please correct the highlighted fields.",
      };
    }
  } catch (error) {
    console.error("validateProductDraft failed", error);
    return {
      ok: false,
      message: "Could not verify this product. Please try again.",
    };
  }

  return { ok: true };
}

/**
 * Delete images that were uploaded for a save that then failed, so a rejected
 * submit leaves nothing behind in Cloudinary.
 *
 * Scoped to the product folder: an admin session shouldn't be able to delete
 * arbitrary assets from the account by passing crafted public ids.
 */
export async function discardUploads(publicIds: string[]): Promise<void> {
  await requireAdmin();

  const scoped = publicIds.filter((publicId) =>
    publicId.startsWith(`${CLOUDINARY_UPLOAD_FOLDER}/`),
  );
  if (scoped.length === 0) return;

  await Promise.allSettled(
    scoped.map(async (publicId) => {
      try {
        await deleteImage(publicId);
      } catch (error) {
        console.error(`Could not discard upload ${publicId}`, error);
      }
    }),
  );
}

export async function createProduct(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  const values = collectValues(formData, PRODUCT_VALUE_FIELDS);
  const parsed = createProductSchema.safeParse(readProductFormData(formData));

  if (!parsed.success) {
    return {
      ok: false,
      errors: toFieldErrors(parsed.error),
      values,
      message: "Please correct the highlighted fields.",
    };
  }

  const {
    name,
    category,
    price,
    description,
    material,
    dimensions,
    variants,
    featured,
    preordersEnabled,
    intent,
  } = parsed.data;

  try {
    await connectDB();
    // The slug and every colourway's SKU are derived and de-duplicated by the
    // model's pre("validate") hooks — nothing here is asked to invent either.
    await Product.create({
      name,
      category: new Types.ObjectId(category),
      price,
      description,
      material,
      dimensions,
      status: intent === "publish" ? "Published" : "Draft",
      featured,
      preordersEnabled,
      // Every colourway is new here, so none carries an id — Mongoose mints one
      // per subdocument, and those are what carts and orders will address.
      variants: variants.map((variant) => ({
        color: variant.color,
        hex: variant.hex,
        sku: variant.sku,
        stock: variant.stock,
        images: variant.images,
      })),
    });
  } catch (error) {
    const duplicates = duplicateKeyErrors(error);
    if (duplicates) {
      return {
        ok: false,
        errors: duplicates,
        values,
        message: "Please correct the highlighted fields.",
      };
    }

    console.error("createProduct failed", error);
    return {
      ok: false,
      values,
      message: "Something went wrong while saving this product.",
    };
  }

  revalidatePath("/admin/products");
  // The homepage renders the featured strip, so it goes stale on any change to
  // what is featured, published, named or priced — not just on the flag.
  revalidatePath("/");
  revalidateTag(FEATURED_PRODUCTS_TAG, "max");
  // Keeps /sitemap.xml honest: publishing, archiving or renaming a piece
  // changes what the crawler should be told about. See CATALOGUE_TAG.
  revalidateTag(CATALOGUE_TAG, "max");
  // redirect() throws by design — it must stay outside the try/catch (§6.6).
  redirect(await productListUrl());
}

export async function updateProduct(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  const values = collectValues(formData, PRODUCT_VALUE_FIELDS);
  const parsed = updateProductSchema.safeParse(readProductFormData(formData));

  if (!parsed.success) {
    return {
      ok: false,
      errors: toFieldErrors(parsed.error),
      values,
      message: "Please correct the highlighted fields.",
    };
  }

  const {
    id,
    name,
    category,
    price,
    description,
    material,
    dimensions,
    variants,
    featured,
    preordersEnabled,
    intent,
  } = parsed.data;

  // Captured before the colourways are replaced, so the cleanup below knows
  // what was dropped — including every photo of a colour that was removed
  // outright.
  let previousImageIds: string[] = [];

  try {
    await connectDB();
    const product = await Product.findById(id);
    if (!product) {
      return { ok: false, values, message: "That product no longer exists." };
    }

    previousImageIds = product.variants.flatMap((variant) =>
      variant.images.map((image) => image.publicId),
    );

    product.name = name;
    product.category = new Types.ObjectId(category);
    product.price = price;
    product.description = description;
    product.material = material;
    product.dimensions = dimensions;
    // Same intent switch as create (D4), so this is also how a draft ships.
    product.status = intent === "publish" ? "Published" : "Draft";
    product.featured = featured;
    product.preordersEnabled = preordersEnabled;
    // An existing colourway keeps its `_id`, which is what every cart line and
    // every past order line addresses. Minting fresh ids on each save would
    // orphan live carts and leave cancelled orders with nowhere to put their
    // stock back — see restoreStock in features/admin/lib/order-actions.ts.
    product.variants = variants.map((variant) => ({
      ...(variant.id ? { _id: new Types.ObjectId(variant.id) } : {}),
      color: variant.color,
      hex: variant.hex,
      sku: variant.sku,
      stock: variant.stock,
      images: variant.images,
      // Mongoose mints `_id` for the entries that arrived without one, so the
      // input is legitimately narrower than the stored subdocument type.
    })) as unknown as typeof product.variants;
    // save() rather than findByIdAndUpdate so the slug hook runs on a rename.
    await product.save();
  } catch (error) {
    const duplicates = duplicateKeyErrors(error);
    if (duplicates) {
      return {
        ok: false,
        errors: duplicates,
        values,
        message: "Please correct the highlighted fields.",
      };
    }

    console.error("updateProduct failed", error);
    return {
      ok: false,
      values,
      message: "Something went wrong while saving this product.",
    };
  }

  // Only reached when the save succeeded — every catch branch above returns.
  await deleteDetachedImages(
    previousImageIds,
    variants.flatMap((variant) =>
      variant.images.map((image) => image.publicId),
    ),
  );

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}`);
  revalidatePath("/");
  revalidateTag(FEATURED_PRODUCTS_TAG, "max");
  // Keeps /sitemap.xml honest: publishing, archiving or renaming a piece
  // changes what the crawler should be told about. See CATALOGUE_TAG.
  revalidateTag(CATALOGUE_TAG, "max");
  // The piece's own page, at once and under its old slug too if this renamed
  // it: the admin is usually the next person to open it.
  expireProductPages([id]);
  redirect(await productListUrl());
}

/**
 * The Featured column on the inventory table, applied as one batch.
 *
 * The table stages star clicks in the browser and sends them all here when the
 * admin presses Apply. One click per request used to mean one write plus one
 * full re-render of the inventory page per star, and curating the strip — ten
 * or twenty clicks in a minute — was enough to trip the Worker's CPU limit and
 * 503 the whole site for a few minutes. Batched, it is one write and one
 * re-render however many stars moved.
 *
 * Deliberately not a partial `updateProduct`: this is one reversible flag, and
 * routing it through the full product schema would mean a piece whose category
 * was since deleted, or whose name now collides, could not be un-featured
 * without first fixing unrelated fields. It writes the one key it owns.
 *
 * The flag is independent of `status` — a Draft can carry it — because the
 * storefront query filters on Published anyway. That way publishing a piece
 * that was already marked puts it straight into the strip, instead of silently
 * dropping the mark while it sat in Draft.
 */
export async function setProductsFeatured(
  changes: { id: string; featured: boolean }[],
): Promise<AdminFormState> {
  await requireAdmin();

  const parsed = productsFeaturedSchema.safeParse(changes);
  if (!parsed.success) {
    return { ok: false, message: "Those changes could not be read." };
  }

  let matched: number;
  try {
    await connectDB();
    const result = await Product.bulkWrite(
      parsed.data.map(({ id, featured }) => ({
        updateOne: { filter: { _id: id }, update: { $set: { featured } } },
      })),
      // Unordered: one product deleted in another tab shouldn't stop the rest.
      { ordered: false },
    );
    matched = result.matchedCount;
  } catch (error) {
    console.error("setProductsFeatured failed", error);
    return {
      ok: false,
      message: "Something went wrong while saving the homepage selection.",
    };
  }

  revalidatePath("/admin/products");
  for (const { id } of parsed.data) revalidatePath(`/admin/products/${id}`);
  revalidatePath("/");
  revalidateTag(FEATURED_PRODUCTS_TAG, "max");
  // Keeps /sitemap.xml honest: publishing, archiving or renaming a piece
  // changes what the crawler should be told about. See CATALOGUE_TAG.
  revalidateTag(CATALOGUE_TAG, "max");

  // Still `ok`: everything that could be saved was, and the staged stars for
  // the products that are gone have nothing left to retry against.
  const missing = parsed.data.length - matched;
  if (missing > 0) {
    return withStaleShopWarning({
      ok: true,
      message: `Saved ${matched} of ${parsed.data.length}. ${missing} no longer ${missing === 1 ? "exists" : "exist"}.`,
    });
  }
  return withStaleShopWarning({
    ok: true,
    message: `Homepage selection updated (${matched} ${matched === 1 ? "change" : "changes"}).`,
  });
}

/**
 * Soft-delete: hides a product from the default admin list and (once built)
 * the storefront, without removing the row. A hard delete would leave any
 * order that references this product's id dangling, so this is the only
 * removal path — nothing here needs an order-count guard, because nothing is
 * actually deleted.
 */
export async function archiveProduct(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  const parsed = productIdSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) {
    return { ok: false, message: "That product no longer exists." };
  }

  try {
    await connectDB();
    const archived = await Product.findByIdAndUpdate(parsed.data.id, {
      status: "Archived",
    });
    if (!archived) {
      return { ok: false, message: "That product no longer exists." };
    }
  } catch (error) {
    console.error("archiveProduct failed", error);
    return {
      ok: false,
      message: "Something went wrong while archiving this product.",
    };
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${parsed.data.id}`);
  // A featured product that leaves Published has to leave the homepage too.
  revalidatePath("/");
  revalidateTag(FEATURED_PRODUCTS_TAG, "max");
  // Keeps /sitemap.xml honest: publishing, archiving or renaming a piece
  // changes what the crawler should be told about. See CATALOGUE_TAG.
  revalidateTag(CATALOGUE_TAG, "max");
  // Its own page has to stop selling it now, not after a stale view.
  expireProductPages([parsed.data.id]);
  return withStaleShopWarning({ ok: true, message: "Product archived." });
}

/**
 * Restores an archived product to Draft — not Published. Bringing a product
 * back into view shouldn't also put it live for sale; the admin publishes
 * deliberately, same as the create/edit intent switch.
 */
export async function restoreProduct(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  const parsed = productIdSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) {
    return { ok: false, message: "That product no longer exists." };
  }

  try {
    await connectDB();
    const restored = await Product.findByIdAndUpdate(parsed.data.id, {
      status: "Draft",
    });
    if (!restored) {
      return { ok: false, message: "That product no longer exists." };
    }
  } catch (error) {
    console.error("restoreProduct failed", error);
    return {
      ok: false,
      message: "Something went wrong while restoring this product.",
    };
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${parsed.data.id}`);
  // A featured product that leaves Published has to leave the homepage too.
  revalidatePath("/");
  revalidateTag(FEATURED_PRODUCTS_TAG, "max");
  // Keeps /sitemap.xml honest: publishing, archiving or renaming a piece
  // changes what the crawler should be told about. See CATALOGUE_TAG.
  revalidateTag(CATALOGUE_TAG, "max");
  // No expireProductPages: Archived -> Draft, so its page 404'd before this
  // and still does. Publishing it later goes through updateProduct.
  return withStaleShopWarning({
    ok: true,
    message: "Product restored to Draft.",
  });
}
