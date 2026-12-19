"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth-guard";
import { connectDB } from "@/lib/db";
import { getDuplicateKeyFields } from "@/lib/mongo-errors";
import { Coupon, Order } from "@/models";
import {
  COUPON_VALUE_FIELDS,
  createCouponSchema,
  deleteCouponSchema,
  readCouponFormData,
  setCouponActiveSchema,
  updateCouponSchema,
} from "@/features/admin/lib/coupon-schema";
import {
  collectValues,
  toFieldErrors,
  type AdminFormState,
} from "@/features/admin/lib/form-state";

// Only the admin list is revalidated: checkout looks a code up fresh every
// time, so no storefront page has one cached.
const COUPONS_PATH = "/admin/coupons";

// No message here names the code: toasts are set in the display face, which
// can't be trusted to show capitals apart from small letters.
const DUPLICATE_CODE = { code: "A coupon with this exact code already exists" };
const GONE = "That coupon no longer exists.";
const USED_NOT_DELETABLE =
  "This code has been used, so it can't be deleted. Turn it off instead.";

export async function createCoupon(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  const values = collectValues(formData, COUPON_VALUE_FIELDS);
  const parsed = createCouponSchema.safeParse(readCouponFormData(formData));
  if (!parsed.success) {
    return { ok: false, errors: toFieldErrors(parsed.error), values };
  }

  const { code, percent, expiresOn: expiresAt, maxUses } = parsed.data;

  // Only on create. An expired coupon must stay editable with its old date.
  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    return {
      ok: false,
      errors: { expiresOn: "That day has already passed" },
      values,
    };
  }

  try {
    await connectDB();
    // Checked by hand as well as by the unique index, which production only
    // has once db:sync-indexes has been run (autoIndex is off on Workers).
    if (await Coupon.exists({ code })) {
      return { ok: false, errors: DUPLICATE_CODE, values };
    }
    await Coupon.create({ code, percent, expiresAt, maxUses, active: true });
  } catch (error) {
    if (getDuplicateKeyFields(error).length > 0) {
      return { ok: false, errors: DUPLICATE_CODE, values };
    }
    console.error("createCoupon failed", error);
    return {
      ok: false,
      values,
      message: "Something went wrong while creating this coupon.",
    };
  }

  revalidatePath(COUPONS_PATH);
  return { ok: true, message: "Coupon created. It works from now." };
}

export async function updateCoupon(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  const values = collectValues(formData, COUPON_VALUE_FIELDS);
  const parsed = updateCouponSchema.safeParse(readCouponFormData(formData));
  if (!parsed.success) {
    const errors = toFieldErrors(parsed.error);
    // The id has no input to show an error under.
    return { ok: false, errors, values, message: errors.id && GONE };
  }

  const { id, code, percent, expiresOn: expiresAt, maxUses } = parsed.data;

  try {
    await connectDB();
    const coupon = await Coupon.findById(id);
    if (!coupon) return { ok: false, values, message: GONE };

    if (code !== coupon.code) {
      // Any order counts here, cancelled ones too: they all show the code.
      if (await Order.exists({ "discount.couponId": coupon._id })) {
        return {
          ok: false,
          errors: {
            code: "This code has been used, so it can't be renamed. Create a new coupon instead",
          },
          values,
        };
      }
      if (await Coupon.exists({ code, _id: { $ne: coupon._id } })) {
        return { ok: false, errors: DUPLICATE_CODE, values };
      }
    }

    coupon.set({ code, percent, expiresAt, maxUses });
    await coupon.save();
  } catch (error) {
    if (getDuplicateKeyFields(error).length > 0) {
      return { ok: false, errors: DUPLICATE_CODE, values };
    }
    console.error("updateCoupon failed", error);
    return {
      ok: false,
      values,
      message: "Something went wrong while saving this coupon.",
    };
  }

  revalidatePath(COUPONS_PATH);
  return { ok: true, message: "Coupon saved." };
}

export async function setCouponActive(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  const parsed = setCouponActiveSchema.safeParse({
    id: formData.get("id"),
    active: formData.get("active"),
  });
  if (!parsed.success) return { ok: false, message: GONE };

  const { id, active } = parsed.data;

  try {
    await connectDB();
    const { matchedCount } = await Coupon.updateOne(
      { _id: id },
      { $set: { active } },
    );
    if (matchedCount === 0) return { ok: false, message: GONE };
  } catch (error) {
    console.error("setCouponActive failed", error);
    return {
      ok: false,
      message: "Something went wrong while updating this coupon.",
    };
  }

  revalidatePath(COUPONS_PATH);
  return {
    ok: true,
    message: active ? "Coupon turned on." : "Coupon turned off.",
  };
}

/**
 * Only a coupon no order has used. Re-creating a deleted code would start its
 * use count again, so a used one is turned off instead.
 */
export async function deleteCoupon(
  _prevState: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();

  const parsed = deleteCouponSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return { ok: false, message: GONE };

  try {
    await connectDB();
    // Same check as the rename guard: any order counts, cancelled ones too.
    if (await Order.exists({ "discount.couponId": parsed.data.id })) {
      return { ok: false, message: USED_NOT_DELETABLE };
    }
    const { deletedCount } = await Coupon.deleteOne({ _id: parsed.data.id });
    if (deletedCount === 0) return { ok: false, message: GONE };
  } catch (error) {
    console.error("deleteCoupon failed", error);
    return {
      ok: false,
      message: "Something went wrong while deleting this coupon.",
    };
  }

  revalidatePath(COUPONS_PATH);
  return { ok: true, message: "Coupon deleted." };
}
