"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import { getSession } from "@/lib/auth-guard";
import { connectDB } from "@/lib/db";
import {
  getMemberDiscountPercent,
  getLiveSettings,
  toDeliveryRates,
} from "@/lib/settings";
import { sendOrderConfirmationEmail } from "@/lib/email";
import { getDuplicateKeyFields } from "@/lib/mongo-errors";
import {
  Order,
  Product,
  type IOrderDiscount,
  type IOrderItem,
  type IProductVariant,
} from "@/models";
// Pure FormData/zod helpers — nothing admin-specific about either, they just
// happen to have been written for the admin actions first.
import { collectValues, toFieldErrors } from "@/features/admin/lib/form-state";
import type { UnavailableLine } from "@/features/cart/lib/types";
import { ORDERS_TAG } from "@/features/orders/lib/cache-tags";
import {
  CHECKOUT_VALUE_FIELDS,
  checkoutSchema,
  readCheckoutFormData,
} from "@/features/checkout/lib/checkout-schema";
import type { CheckoutFormState } from "@/features/checkout/lib/checkout-state";
import {
  couponRefusalMessage,
  type CouponRefusal,
  type CouponRefusalReason,
} from "@/features/checkout/lib/coupon-code";
import {
  countCouponUses,
  findUsableCoupon,
} from "@/features/checkout/lib/coupons";
import {
  getDeliveryFee,
  getDeliveryZone,
  getDivisionForDistrict,
} from "@/features/checkout/lib/delivery";
import {
  pickDiscount,
  type AppliedDiscount,
} from "@/features/checkout/lib/discount";
import {
  canPreorder,
  PREORDER_DISCOUNT_PERCENT,
  promisedDeliveryDate,
} from "@/features/checkout/lib/preorder";
import { appendReceipt } from "@/features/checkout/lib/receipt";
import {
  buildPurchaseContext,
  sendMetaPurchase,
} from "@/features/tracking/lib/meta-capi";
import { revalidateSoldOutBadges } from "@/features/products/lib/sold-out-cache";
import { expireProductPages } from "@/features/products/lib/product-page-cache";
import {
  generateOrderNumber,
  ORDER_NUMBER_ATTEMPTS,
} from "@/features/orders/lib/order-number";

/** The product fields an order line is snapshotted from. */
type PurchasableProduct = {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  price: number;
  status: string;
  /** Missing means on — see models/Product.ts. */
  preordersEnabled?: boolean;
  /** SKU, stock and photographs all live per colourway — see models/Product.ts. */
  variants: IProductVariant[];
};

const RETRY_MESSAGE =
  "Something went wrong while placing your order. Nothing has been charged — please try again.";

/**
 * Why this colourway can't be pre-ordered, or null when it can. Stock is
 * checked first: a piece that came back should be sold, not promised.
 */
function refusePreorder(
  product: Pick<PurchasableProduct, "status" | "preordersEnabled"> | null,
  variant: { stock: number } | undefined,
): Pick<CheckoutFormState, "preorderRefused" | "message"> | null {
  const onSale = product?.status === "Published" ? product : null;
  if (onSale && variant && variant.stock > 0) {
    return {
      preorderRefused: { available: variant.stock },
      message:
        "Good news: this piece is back in stock, so your pre-order was not placed. You can buy it now and get it sooner.",
    };
  }
  if (
    onSale &&
    variant &&
    canPreorder(
      { preordersEnabled: onSale.preordersEnabled !== false },
      variant,
    )
  ) {
    return null;
  }
  return {
    preorderRefused: { available: 0 },
    message:
      "Pre-orders for this piece have closed, so nothing was placed. Please choose another colour or piece.",
  };
}

/** Put an abandoned order's units back on the shelf. */
async function returnStock(lines: IOrderItem[]) {
  if (lines.length === 0) return;
  await Product.bulkWrite(
    lines.map((line) => ({
      updateOne: {
        // Addressed by colourway, mirroring the decrement: returning the units
        // to the product would put them back on whichever colour happened to
        // sit first in the array.
        filter: { _id: line.product, "variants._id": line.variantId },
        update: { $inc: { "variants.$.stock": line.qty } },
      },
    })),
  );
}

/**
 * placeOrder's answer. `couponRefused` is set when the applied code stopped
 * working before the order went in; `message` then says what happens instead.
 */
type PlaceOrderState = CheckoutFormState & { couponRefused?: CouponRefusal };

/**
 * Cancel a Draft that will not become an order. It doesn't touch stock: the
 * caller returns whatever the Draft took. False when it was no longer a Draft.
 */
async function voidDraft(
  draftId: Types.ObjectId,
  {
    idempotencyKey,
    orderNumber,
    note,
  }: { idempotencyKey: string; orderNumber: string; note: string },
): Promise<boolean> {
  const cancelledAt = new Date();
  const { modifiedCount } = await Order.updateOne(
    { _id: draftId, status: "Draft" },
    {
      $set: {
        status: "Cancelled",
        cancelledAt,
        // Set even though this order holds no units: it's what stops a later
        // cancel restoring stock a second time.
        stockRestoredAt: cancelledAt,
        // Release the key. This attempt never became an order, so the
        // customer has to be able to retry the very same cart — and their key
        // only rotates when the cart changes. Suffixed with the (unique)
        // order number so the released form stays unique against the index.
        idempotencyKey: `${idempotencyKey}:void:${orderNumber}`,
      },
      $push: {
        statusHistory: { status: "Cancelled", at: cancelledAt, note },
      },
    },
  );
  return modifiedCount === 1;
}

/**
 * Place a cash-on-delivery order.
 *
 * Guest-first: there is no requireAuth() here, because Better Auth requires
 * email verification before sign-in and gating checkout on an account would
 * make it impossible to finish an order in one sitting. That makes this a
 * fully public HTTP endpoint, so every input is treated as hostile and every
 * figure — price, discount, delivery fee, total — is recomputed from the
 * database. The client's cart is read as a list of (productId, variantId, qty)
 * and nothing more.
 *
 * Order of operations, and why:
 *   1. parse + normalise
 *   2. if this idempotencyKey already placed an order, go to its success page
 *      — before any check below, so a retry still gets there when the coupon
 *      it used has since expired or run out
 *   3. load the products, refuse the whole order if any line can't be filled
 *   4. recompute all money server-side: read the session (the member discount
 *      needs it), look the coupon up, and refuse if the code is unusable (with
 *      the total they would get without it) or the discount is smaller, or
 *      the total bigger, than the customer was shown
 *   5. claim the idempotencyKey by creating a Draft — before any stock moves,
 *      so a double-submit collides here rather than decrementing twice
 *   6. for a coupon with a use limit, count its uses again with this Draft
 *      included, and void the Draft if that is over the limit
 *   7. guarded per-line $inc decrements
 *   8. roll back and void the Draft if any line lost its race, or
 *   9. flip the Draft to Pending
 *
 * A pre-order takes the same steps with one line and no stock. Step 3 asks
 * whether it can be pre-ordered instead of whether it can be filled, and steps
 * 7 and 8 become that same question again: the piece must still be out of
 * stock, or the Draft is voided. `stockCommittedAt` is never set and nothing is
 * ever added to `decremented`, which is what keeps every rollback from giving
 * back units it never took.
 *
 * An error after step 5 (a dropped connection, say) also voids the Draft and
 * returns what it took, or the customer's retry would be told the order is
 * still being placed until the admin's sweep. Only a crash leaves one behind.
 *
 * No MongoDB transaction: each guarded `updateOne` is atomic on its own, and
 * the explicit rollback in step 8 supplies the cross-line atomicity a
 * transaction would have bought — without pinning a connection (which fights
 * the cached global connection in lib/db.ts) or turning a hot product into
 * WriteConflict retry storms.
 */
export async function placeOrder(
  _prevState: CheckoutFormState,
  formData: FormData,
): Promise<PlaceOrderState> {
  const values = collectValues(formData, CHECKOUT_VALUE_FIELDS);

  // The shop's own settings, read once and used for three things below: whether
  // orders are being taken at all, the member discount, and what delivery costs.
  //
  // Read live, not from the cache: closing the shop has to stop orders at once,
  // even when the cached copy couldn't be expired. It also cannot throw, which
  // is why it is safe to have it this early, ahead of the try/catch: a failure
  // falls back to the cached copy rather than refusing the order.
  const settings = await getLiveSettings();
  const quote = {
    rates: toDeliveryRates(settings),
    memberPercent: getMemberDiscountPercent(settings),
  };

  // Refused server-side, not merely hidden in the UI. /checkout stops
  // rendering the form while the shop is closed, but the form is a public HTTP
  // endpoint: a tab opened before the switch was flipped still holds a live
  // one, and a direct POST never saw the page at all. This is the only check
  // that actually stops an order.
  if (settings.maintenanceMode || settings.ordersPaused) {
    return {
      ok: false,
      values,
      message: settings.maintenanceMode
        ? settings.maintenanceMessage
        : settings.ordersPausedMessage,
    };
  }

  const parsed = checkoutSchema.safeParse(readCheckoutFormData(formData));

  if (!parsed.success) {
    return {
      ok: false,
      errors: toFieldErrors(parsed.error),
      values,
      message: "Please correct the highlighted fields.",
    };
  }

  const {
    fullName,
    phone,
    email,
    district,
    thana,
    street,
    notes,
    items,
    isPreorder,
    idempotencyKey,
    attribution,
    couponCode,
    expectedDiscountPercent,
    expectedTotal,
  } = parsed.data;

  // Derived, never taken from the form — the Division select exists only to
  // shorten the district list.
  const division = getDivisionForDistrict(district);
  if (!division) {
    return {
      ok: false,
      errors: { district: "Select your district" },
      values,
      message: "Please correct the highlighted fields.",
    };
  }

  let placedOrderNumber: string | null = null;
  let receiptEmail: string | undefined;
  let summary: {
    items: IOrderItem[];
    /** Before the discount. */
    subtotal: number;
    discount?: AppliedDiscount;
    deliveryFee: number;
    totalAmount: number;
    /** Pre-orders only. */
    promisedDeliveryAt?: Date;
  } | null = null;
  /** Set when a decrement leaves a colourway at zero. */
  let soldOutChanged = false;
  /**
   * True only when this request flipped its own Draft to Pending — never on a
   * replay, never on a rollback. Gates the server-side Meta Purchase.
   */
  let justPlaced = false;
  let committedAt: Date | null = null;
  /** This request's own Draft, until it becomes an order or is voided. */
  let openDraft: { id: Types.ObjectId; orderNumber: string } | null = null;
  /** Lines whose stock that Draft has taken. */
  let decremented: IOrderItem[] = [];

  try {
    await connectDB();

    // Fast path for a double-submit whose first attempt already finished.
    const prior = await Order.findOne({ idempotencyKey })
      .select("orderNumber status")
      .lean<{ orderNumber: string; status: string } | null>();

    if (prior) {
      if (prior.status === "Draft") {
        // A Draft with this key means a placement is mid-flight (or crashed
        // between claiming the key and committing stock). Never start a second.
        return {
          ok: false,
          values,
          message:
            "We're still placing this order. Give it a moment, then refresh this page.",
        };
      }
      if (prior.status === "Cancelled") {
        // Never redirect to /checkout/success for a cancelled order — that
        // announces "Order Confirmed" about an order holding no stock.
        //
        // An attempt that lost a stock or coupon race releases its key (see
        // voidDraft), so it never reaches here; this is the other case — an order
        // that really was placed and was cancelled afterwards. It can't be
        // replayed, and its key can't be reused, so the customer is told to
        // touch the cart, which rotates the key and frees them to re-order.
        // A pre-order has no cart to touch, so its page swaps the key itself.
        if (isPreorder) {
          return {
            ok: false,
            values,
            keySpent: true,
            message:
              "That pre-order was cancelled, so it can't be reopened. Press Place pre-order again to place a new one.",
          };
        }
        return {
          ok: false,
          values,
          message:
            "That order was cancelled, so it can't be reopened. Adjust your cart and place it again.",
        };
      }
      placedOrderNumber = prior.orderNumber;
    }

    if (!placedOrderNumber) {
      // Deduped: two colourways of one piece are two lines against one
      // document, and asking Mongo for it twice would be a wasted read.
      const products = await Product.find({
        _id: {
          $in: [...new Set(items.map((line) => line.productId))].map(
            (id) => new Types.ObjectId(id),
          ),
        },
      })
        .select("name slug price status preordersEnabled variants")
        .lean<PurchasableProduct[]>();

      const byId = new Map(
        products.map((product) => [String(product._id), product]),
      );

      /** The colourway a line names, or undefined if it no longer exists. */
      const findVariant = (
        product: PurchasableProduct | undefined,
        variantId: string,
      ) =>
        product?.variants?.find((variant) => String(variant._id) === variantId);

      // Checked before anything is written: an order that can't be filled
      // should never create a row at all.
      if (isPreorder) {
        // The schema allows a pre-order exactly one line.
        const product = byId.get(items[0].productId);
        const refusal = refusePreorder(
          product ?? null,
          findVariant(product, items[0].variantId),
        );
        if (refusal) return { ok: false, values, ...refusal };
      }

      const unavailable: UnavailableLine[] = [];
      for (const line of isPreorder ? [] : items) {
        const product = byId.get(line.productId);
        const variant = findVariant(product, line.variantId);

        // A deleted colourway is treated exactly like an unpublished product:
        // there is nothing to sell, and the cart is told to drop the line.
        if (!product || product.status !== "Published" || !variant) {
          unavailable.push({
            productId: line.productId,
            variantId: line.variantId,
            name: product?.name ?? "One of your pieces",
            color: variant?.color ?? "",
            available: 0,
            requested: line.qty,
            reason: "unpublished",
          });
        } else if (variant.stock <= 0) {
          unavailable.push({
            productId: line.productId,
            variantId: line.variantId,
            name: product.name,
            color: variant.color,
            available: 0,
            requested: line.qty,
            reason: "sold-out",
          });
        } else if (variant.stock < line.qty) {
          unavailable.push({
            productId: line.productId,
            variantId: line.variantId,
            name: product.name,
            color: variant.color,
            available: variant.stock,
            requested: line.qty,
            reason: "insufficient-stock",
          });
        }
      }

      if (unavailable.length > 0) {
        return {
          ok: false,
          values,
          unavailable,
          message:
            "Your cart has changed since you started. Nothing was placed.",
        };
      }

      // Every display field is snapshotted here. Nothing on an order screen
      // ever reads through to the live product again.
      const orderItems: IOrderItem[] = items.map((line) => {
        const product = byId.get(line.productId)!;
        // Non-null: the loop above returned for every line whose product or
        // colourway was missing, so anything reaching here has both.
        const variant = findVariant(product, line.variantId)!;
        return {
          product: product._id,
          variantId: variant._id,
          name: product.name,
          color: variant.color,
          // The variant's SKU and photograph, not the product's — the shelf is
          // picked by colourway and the receipt should show what was bought.
          sku: variant.sku,
          slug: product.slug,
          price: product.price,
          qty: line.qty,
          lineTotal: product.price * line.qty,
          thumbnail: variant.images[0]?.url,
        };
      });

      const subtotal = orderItems.reduce(
        (total, line) => total + line.lineTotal,
        0,
      );

      // A session means a verified member, which is what earns the member
      // discount. It also attaches the order to the account further down, but
      // an account is never required.
      const session = await getSession();
      const memberPercent = session ? getMemberDiscountPercent(settings) : 0;
      const preorderPercent = isPreorder ? PREORDER_DISCOUNT_PERCENT : 0;

      const deliveryZone = getDeliveryZone(district);
      // Priced from the shop's settings, read server-side at the top of this
      // action — never from anything the client sent. The checkout page quotes
      // the same numbers, but only so the customer can see them; this is the
      // figure that becomes money, and it is computed here from scratch.
      // The subtotal before the discount decides free delivery, so a discount
      // can never cost the customer theirs.
      const deliveryFee = getDeliveryFee(
        deliveryZone,
        subtotal,
        toDeliveryRates(settings),
      );

      // The applied code stopped working while the page was open. Rather than
      // a dead end, the customer is quoted the order without it, with the
      // member discount when they have one. Nothing is placed: that total is
      // higher than the one they saw, so it takes a second press.
      const refuseCoupon = (reason: CouponRefusalReason): PlaceOrderState => {
        const fallback = pickDiscount(subtotal, {
          memberPercent,
          preorderPercent,
        });
        const couponRefused: CouponRefusal = {
          reason,
          discountPercent: fallback?.percent ?? 0,
          discountKind: fallback?.kind,
          isPreorder,
          total: subtotal - (fallback?.amount ?? 0) + deliveryFee,
        };
        return {
          ok: false,
          values,
          couponRefused,
          quote,
          message: couponRefusalMessage(couponRefused),
        };
      };

      const lookup = couponCode ? await findUsableCoupon(couponCode) : null;
      if (lookup && !lookup.ok) return refuseCoupon(lookup.reason);
      const coupon = lookup?.ok ? lookup.coupon : null;

      const discount = pickDiscount(subtotal, {
        memberPercent,
        coupon,
        preorderPercent,
      });
      // A bigger discount than the one on screen is fine; a smaller one would
      // charge more than the customer agreed to.
      if ((discount?.percent ?? 0) < (expectedDiscountPercent ?? 0)) {
        return {
          ok: false,
          values,
          discountChanged: true,
          quote,
          message:
            "Your discount has changed since you opened this page, so nothing was placed. Check the new total, then place your order again.",
        };
      }
      // Null when another discount won, so the code is neither recorded
      // nor used up.
      const appliedCoupon = discount?.kind === "coupon" ? coupon : null;
      const orderDiscount: IOrderDiscount | undefined = discount
        ? {
            ...discount,
            ...(appliedCoupon && {
              couponId: new Types.ObjectId(appliedCoupon.id),
            }),
          }
        : undefined;

      const totalAmount = subtotal - (discount?.amount ?? 0) + deliveryFee;

      // The same promise for everything else in the total: a price or delivery
      // fee raised while the page was open is shown before it is charged.
      if (expectedTotal !== undefined && totalAmount > expectedTotal) {
        return {
          ok: false,
          values,
          totalChanged: true,
          quote,
          message:
            "A price has changed since you opened this page, so nothing was placed. Check the new total, then place your order again.",
        };
      }

      // Attach the order to the account when there is one, but never require
      // one. A signed-in customer's email is also stored as guestEmail so the
      // receipt and the claim-by-email path behave identically either way.
      const userId =
        session?.user.id && Types.ObjectId.isValid(session.user.id)
          ? new Types.ObjectId(session.user.id)
          : undefined;
      const contactEmail = email ?? session?.user.email ?? undefined;

      const claimedAt = new Date();
      const promisedDeliveryAt = isPreorder
        ? promisedDeliveryDate(claimedAt)
        : undefined;
      let draftId: Types.ObjectId | null = null;
      let orderNumber = "";

      // The order number is random, so a collision is possible but rare; the
      // unique index is what actually guarantees it, and this is the retry.
      for (let attempt = 0; attempt < ORDER_NUMBER_ATTEMPTS; attempt += 1) {
        orderNumber = generateOrderNumber(claimedAt);
        try {
          const draft = await Order.create({
            orderNumber,
            idempotencyKey,
            userId,
            guestEmail: contactEmail,
            phoneKey: phone,
            items: orderItems,
            shippingAddress: {
              fullName,
              phone,
              division,
              district,
              thana,
              street,
              notes,
            },
            deliveryZone,
            subtotal,
            discount: orderDiscount,
            deliveryFee,
            totalAmount,
            attribution,
            ...(isPreorder && { isPreorder, promisedDeliveryAt }),
            status: "Draft",
            paymentStatus: "pending",
            statusHistory: [{ status: "Draft", at: claimedAt }],
          });
          draftId = draft._id as Types.ObjectId;
          openDraft = { id: draftId, orderNumber };
          break;
        } catch (error) {
          const duplicated = getDuplicateKeyFields(error);

          if (duplicated.includes("idempotencyKey")) {
            // Two submits raced past the findOne above. The other one owns it.
            return {
              ok: false,
              values,
              message:
                "We're still placing this order. Give it a moment, then refresh this page.",
            };
          }
          if (duplicated.includes("orderNumber")) continue; // re-roll
          throw error;
        }
      }

      if (!draftId) {
        console.error(
          `placeOrder could not mint a free order number in ${ORDER_NUMBER_ATTEMPTS} attempts`,
        );
        return { ok: false, values, message: RETRY_MESSAGE };
      }

      // Another order may have taken the last use since the lookup above.
      // Counting after our own Draft is saved closes that gap: of any orders
      // racing for it, whichever saved last sees them all. Both may be
      // refused, but the limit is never passed. No stock has moved yet, so
      // there is nothing to roll back.
      if (
        appliedCoupon &&
        appliedCoupon.maxUses !== null &&
        (await countCouponUses(appliedCoupon.id)) > appliedCoupon.maxUses
      ) {
        await voidDraft(draftId, {
          idempotencyKey,
          orderNumber,
          note: "Coupon use limit reached at placement",
        });
        openDraft = null;
        return refuseCoupon("used_up");
      }

      // A pre-order is only for a piece that is out of stock. Asked again on a
      // fresh read, in case it was restocked while the order was being worked
      // out. No stock has moved, so there is nothing to roll back.
      if (isPreorder) {
        const [line] = orderItems;
        const current = await Product.findOne(
          { _id: line.product },
          {
            status: 1,
            preordersEnabled: 1,
            variants: { $elemMatch: { _id: line.variantId } },
          },
        ).lean<PurchasableProduct | null>();
        const refusal = refusePreorder(current, current?.variants?.[0]);
        if (refusal) {
          await voidDraft(draftId, {
            idempotencyKey,
            orderNumber,
            note: "No longer available to pre-order at placement",
          });
          openDraft = null;
          return { ok: false, values, ...refusal };
        }
      }

      // Stock is not reserved at add-to-cart, so this is the first and only
      // moment it moves. The filter does the checking: matching the colourway
      // and `stock: {$gte: qty}` in one $elemMatch makes the read-and-write a
      // single atomic operation, which a read-then-check-then-write could never
      // be. `variants.$` writes back to exactly the element that matched, so
      // decrementing the black bifold can never touch the tan one.
      let lost: UnavailableLine | null = null;

      // A pre-order takes no stock, so it never enters this loop.
      for (const line of isPreorder ? [] : orderItems) {
        // findOneAndUpdate rather than updateOne only so the write hands back
        // what it left behind: same filter, same $inc, still one atomic
        // operation. The projection trims the answer to this one colourway.
        const updated = await Product.findOneAndUpdate(
          {
            _id: line.product,
            status: "Published",
            variants: {
              $elemMatch: { _id: line.variantId, stock: { $gte: line.qty } },
            },
          },
          { $inc: { "variants.$.stock": -line.qty } },
          {
            returnDocument: "after",
            projection: { variants: { $elemMatch: { _id: line.variantId } } },
          },
        ).lean<{ variants?: { stock: number }[] } | null>();

        if (updated) {
          decremented.push(line);
          // This order took the last one: the cached grids now owe this
          // colourway a "Sold out" badge. Stays set if the order is rolled
          // back below, since the grids may have been refilled at zero.
          if ((updated.variants?.[0]?.stock ?? 0) <= 0) soldOutChanged = true;
          continue;
        }

        // Someone else got there first between the pre-check and now. Projected
        // down to the one colourway rather than pulling the whole variants
        // array back just to read a single number off it.
        const current = await Product.findOne(
          { _id: line.product },
          { status: 1, variants: { $elemMatch: { _id: line.variantId } } },
        ).lean<{ status: string; variants?: { stock: number }[] } | null>();
        const available =
          current && current.status === "Published"
            ? Math.max(0, current.variants?.[0]?.stock ?? 0)
            : 0;

        lost = {
          productId: String(line.product),
          variantId: String(line.variantId),
          name: line.name,
          color: line.color,
          available,
          requested: line.qty,
          reason: available === 0 ? "sold-out" : "insufficient-stock",
        };
        break;
      }

      if (lost) {
        // Orders are all-or-nothing — never ship a partial order.
        const taken = decremented;
        // Emptied first, so an error below can't return them a second time.
        decremented = [];
        await returnStock(taken);

        await voidDraft(draftId, {
          idempotencyKey,
          orderNumber,
          note: "Insufficient stock at placement",
        });
        openDraft = null;

        // The rollback brought those units back; if one of them had been the
        // last, a grid refilled in the meantime may be showing it sold out.
        if (soldOutChanged) revalidateSoldOutBadges();
        // Same window for the product pages: one rendered between the
        // decrement and the rollback would keep the lower count for days.
        // Only the lines that actually moved — `lost` never did.
        expireProductPages(taken.map((line) => line.product));

        return {
          ok: false,
          values,
          unavailable: [lost],
          message:
            "Your cart has changed since you started. Nothing was placed.",
        };
      }

      // Only now is the order real.
      committedAt = new Date();
      const committed = await Order.updateOne(
        { _id: draftId, status: "Draft" },
        {
          $set: {
            status: "Pending",
            ...(!isPreorder && { stockCommittedAt: committedAt }),
            placedAt: committedAt,
          },
          $push: { statusHistory: { status: "Pending", at: committedAt } },
        },
      );
      justPlaced = committed.modifiedCount === 1;
      openDraft = null;

      placedOrderNumber = orderNumber;
      receiptEmail = contactEmail;
      summary = {
        items: orderItems,
        subtotal,
        discount: discount ?? undefined,
        deliveryFee,
        totalAmount,
        promisedDeliveryAt,
      };
    }
  } catch (error) {
    console.error("placeOrder failed", error);
    if (openDraft) {
      try {
        // Stock goes back only if this voided the Draft: when the error came
        // from the very last write, the order may in fact have been placed.
        const voided = await voidDraft(openDraft.id, {
          idempotencyKey,
          orderNumber: openDraft.orderNumber,
          note: "Error at placement",
        });
        if (voided) {
          await returnStock(decremented);
          if (soldOutChanged) revalidateSoldOutBadges();
          expireProductPages(decremented.map((line) => line.product));
        }
      } catch (cleanupError) {
        console.error(
          `placeOrder could not clean up ${openDraft.orderNumber}`,
          cleanupError,
        );
      }
    }
    return { ok: false, values, message: RETRY_MESSAGE };
  }

  // The receipt cookie is what lets /checkout/success show this order in full
  // without a phone number in the URL.
  await appendReceipt({ orderNumber: placedOrderNumber, phoneKey: phone });

  // Server-side Meta Purchase (marketing/tracking-plan.md §5). The context is
  // read now, while cookies()/headers() are in scope; the POST itself runs in
  // after(), so it never delays the redirect. Nothing here may throw into the
  // order: sendMetaPurchase never rejects, and the rest is caught.
  if (justPlaced && summary && committedAt) {
    try {
      const capi = await buildPurchaseContext();
      if (capi) {
        const pending = sendMetaPurchase(capi, {
          orderNumber: placedOrderNumber,
          committedAt,
          phoneKey: phone,
          email: receiptEmail,
          summary,
          attribution,
        });
        try {
          after(pending);
        } catch {
          // No request scope to hand it to: let it run unattended.
          void pending;
        }
      }
    } catch (error) {
      console.error(
        "[capi] skipped",
        error instanceof Error ? error.name : "unknown",
      );
    }
  }

  if (receiptEmail && summary) {
    // Awaited but never allowed to throw: the order is already placed and
    // committed, so a Resend hiccup must not turn into a failed checkout.
    try {
      await sendOrderConfirmationEmail({
        to: receiptEmail,
        orderNumber: placedOrderNumber,
        customerName: fullName,
        items: summary.items.map((line) => ({
          name: line.name,
          color: line.color,
          qty: line.qty,
          lineTotal: line.lineTotal,
        })),
        subtotal: summary.subtotal,
        discount: summary.discount,
        deliveryFee: summary.deliveryFee,
        totalAmount: summary.totalAmount,
        promisedDeliveryAt: summary.promisedDeliveryAt,
      });
    } catch (error) {
      console.error("Order confirmation email failed", error);
    }
  }

  revalidatePath("/admin/orders");
  revalidateTag(ORDERS_TAG, "max");
  // A pre-order moves no stock, so no storefront page has changed and none is
  // expired: each of these is a KV write.
  if (!isPreorder) {
    revalidatePath("/collection");
    // Every piece in the order now shows a lower count. By product id rather
    // than by path: one tag covers the page under any slug it has had.
    expireProductPages((summary?.items ?? []).map((line) => line.product));
  }
  // Only when a colourway sold out: every other order leaves the cached grids
  // showing exactly what they showed before (see revalidateSoldOutBadges).
  if (soldOutChanged) revalidateSoldOutBadges();

  // redirect() throws by design — it must stay outside the try/catch (§6.6).
  redirect(`/checkout/success?order=${encodeURIComponent(placedOrderNumber)}`);
}
