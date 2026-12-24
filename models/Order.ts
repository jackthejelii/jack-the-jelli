import mongoose, { Schema } from "mongoose";
import { defineModel } from "@/lib/db";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderStatus,
  type PaymentStatus,
} from "@/features/orders/lib/order-status";
import {
  DELIVERY_ZONES,
  type DeliveryZone,
} from "@/features/checkout/lib/delivery";
import {
  DISCOUNT_KINDS,
  type DiscountKind,
} from "@/features/checkout/lib/discount";

/**
 * A line as it was at the moment of purchase.
 *
 * Every display field is snapshotted rather than populated from the live
 * product. Nothing on an order screen ever reads through `product` — it is
 * kept for provenance only (stock restore on cancel, "what did this customer
 * buy" reporting) — so renaming, repricing, or archiving a product can never
 * rewrite order history.
 */
export interface IOrderItem {
  product: mongoose.Types.ObjectId;
  /**
   * Which colourway of that product. Unlike `product` this is not provenance
   * only — it is the address the stock restore on cancel/return decrements
   * back into, so an order line without it cannot be un-sold.
   */
  variantId: mongoose.Types.ObjectId;
  name: string;
  /**
   * The colour as it was named at purchase, e.g. "Black". Snapshotted like
   * every other display field: renaming a colourway must not rewrite what a
   * past receipt or packing list says was shipped.
   */
  color: string;
  /** The *variant's* SKU — what is actually picked off the shelf. */
  sku: string;
  slug: string;
  /** Unit price in whole taka, as charged. */
  price: number;
  qty: number;
  /** price × qty, stored so a historical total never depends on re-multiplying. */
  lineTotal: number;
  thumbnail?: string;
}

export interface IShippingAddress {
  fullName: string;
  /** As typed by the customer, for the confirmation call. */
  phone: string;
  division: string;
  district: string;
  /** Upazila / thana — free text for the MVP. */
  thana: string;
  street: string;
  notes?: string;
}

export interface IOrderStatusEntry {
  status: OrderStatus;
  at: Date;
  note?: string;
}

/**
 * Where the customer came from, as their arrival link said: the utm_* tags,
 * whether it was a Meta or Google ad click, the landing path and the referring
 * host. Captured in the browser (features/tracking/lib/attribution.ts, last
 * non-direct touch within 30 days) and saved with the order for the admin's
 * "Source" panel. Absent on direct orders and on every order placed before
 * this field existed.
 */
export interface IOrderAttribution {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  /** Meta click ID. Kept for the Conversions API; never displayed. */
  fbclid?: string;
  /** Google click ID. Never displayed. */
  gclid?: string;
  /** Path only, no query string. */
  landingPage?: string;
  /** Host only. */
  referrer?: string;
  /** When the browser recorded the tags. */
  capturedAt?: Date;
}

/**
 * The discount as it was applied. A snapshot like the line items, so editing
 * or deleting a coupon never changes what a past order says it cost.
 */
export interface IOrderDiscount {
  kind: DiscountKind;
  percent: number;
  /** Whole taka off `subtotal`. */
  amount: number;
  /** Coupons only, in the admin's exact capitals. */
  code?: string;
  /**
   * Coupons only. What coupon uses are counted by (countCouponUses), so it is
   * never set when the member discount won over a coupon.
   */
  couponId?: mongoose.Types.ObjectId;
}

export interface IOrder {
  orderNumber: string;
  /**
   * Minted by the client and unique — the double-submit guard. Claimed before
   * any stock is touched, so an E11000 here means "you already placed this".
   */
  idempotencyKey: string;
  /**
   * Plain ObjectId, deliberately NOT a `ref`: Better Auth owns the `user`
   * collection and there is no models/User.ts to point at, so populate() would
   * throw MissingSchemaError.
   *
   * Nullable: set to null when the account is hard-deleted, which is also what
   * a guest checkout looks like.
   */
  userId?: mongoose.Types.ObjectId | null;
  /**
   * The *only* signal that this order's customer was deleted.
   *
   * A null `userId` alone says nothing — most orders on a COD storefront are
   * placed as a guest and never had one. Only this stamp distinguishes "the
   * account behind this order was erased" from "there never was an account",
   * and it is what stops claimGuestOrders re-attaching the history if the same
   * email signs up again.
   */
  customerDeletedAt?: Date | null;
  /** Lowercased. What claimGuestOrders matches a verified email against. */
  guestEmail?: string;
  /** Normalised to 01XXXXXXXXX — the /track lookup key, never displayed. */
  phoneKey: string;
  items: IOrderItem[];
  shippingAddress: IShippingAddress;
  deliveryZone: DeliveryZone;
  /** Products only, before any discount. */
  subtotal: number;
  /** Absent when none applied, and on orders older than this field. */
  discount?: IOrderDiscount;
  deliveryFee: number;
  /** subtotal - (discount?.amount ?? 0) + deliveryFee. */
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  /**
   * A pre-order: one colourway that was out of stock. It took no units, so
   * cancelling or voiding it must never give any back. Absent on normal orders.
   */
  isPreorder?: boolean;
  /** Pre-orders only: the day we promised delivery by, fixed at placement. */
  promisedDeliveryAt?: Date;
  /**
   * Set when the guarded $inc decrements succeeded. Never set on a pre-order.
   */
  stockCommittedAt?: Date;
  /** Set exactly once, by whichever cancel wins the race. */
  stockRestoredAt?: Date;
  /**
   * Each stamps the *first* time the order reached that state. Statuses can be
   * moved backwards to fix a mis-click, and re-entering a state must not
   * rewrite when it was originally reached — statusHistory carries the full
   * trail, these carry the milestone.
   */
  placedAt?: Date;
  confirmedAt?: Date;
  shippedAt?: Date;
  deliveredAt?: Date;
  cancelledAt?: Date;
  returnedAt?: Date;
  /**
   * When an admin last set paymentStatus. Payment no longer follows from the
   * delivery timeline, so without this there's no record of when it settled.
   */
  paymentUpdatedAt?: Date;
  statusHistory: IOrderStatusEntry[];
  attribution?: IOrderAttribution;
  createdAt?: Date;
  updatedAt?: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    color: { type: String, required: true },
    sku: { type: String, required: true },
    slug: { type: String, required: true },
    // BDT, whole taka — matches models/Product.ts.
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
    thumbnail: { type: String },
  },
  { _id: false },
);

const shippingAddressSchema = new Schema<IShippingAddress>(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    division: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    thana: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
  },
  { _id: false },
);

const statusEntrySchema = new Schema<IOrderStatusEntry>(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    at: { type: Date, required: true },
    note: { type: String, trim: true },
  },
  { _id: false },
);

// Every field is optional and length-capped: this is marketing data from the
// browser, already trimmed and capped by the checkout schema, and capped again
// here so no other writer can grow an order document with it.
const attributionText = { type: String, trim: true, maxlength: 200 };

const attributionSchema = new Schema<IOrderAttribution>(
  {
    source: attributionText,
    medium: attributionText,
    campaign: attributionText,
    content: attributionText,
    term: attributionText,
    fbclid: attributionText,
    gclid: attributionText,
    landingPage: attributionText,
    referrer: attributionText,
    capturedAt: { type: Date },
  },
  { _id: false },
);

const discountSchema = new Schema<IOrderDiscount>(
  {
    kind: { type: String, enum: DISCOUNT_KINDS, required: true },
    percent: { type: Number, required: true, min: 0, max: 100 },
    amount: { type: Number, required: true, min: 0 },
    code: { type: String },
    couponId: { type: Schema.Types.ObjectId },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    idempotencyKey: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId },
    customerDeletedAt: { type: Date, default: null },
    guestEmail: { type: String, lowercase: true, trim: true },
    phoneKey: { type: String, required: true, index: true },
    items: { type: [orderItemSchema], required: true },
    shippingAddress: { type: shippingAddressSchema, required: true },
    deliveryZone: { type: String, enum: DELIVERY_ZONES, required: true },
    subtotal: { type: Number, required: true, min: 0 },
    // `default: undefined` so an undiscounted order has no `discount` at all.
    discount: { type: discountSchema, default: undefined },
    deliveryFee: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "Draft",
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "pending",
      required: true,
    },
    // No defaults: a normal order carries neither field.
    isPreorder: { type: Boolean },
    promisedDeliveryAt: { type: Date },
    stockCommittedAt: { type: Date },
    stockRestoredAt: { type: Date, default: null },
    placedAt: { type: Date },
    confirmedAt: { type: Date },
    shippedAt: { type: Date },
    deliveredAt: { type: Date },
    cancelledAt: { type: Date },
    returnedAt: { type: Date },
    paymentUpdatedAt: { type: Date },
    statusHistory: { type: [statusEntrySchema], default: [] },
    // Additive and unindexed. `default: undefined` keeps direct orders free
    // of an empty `attribution: {}`.
    attribution: { type: attributionSchema, default: undefined },
  },
  { timestamps: true },
);

// The admin list filters on status then sorts by recency; without the sort key
// in the same index Mongo sorts the whole matching set in memory.
orderSchema.index({ status: 1, createdAt: -1 });

// The reporting range scan behind /admin and /admin/logistics. Those group by
// `placedAt` — the moment an order actually became an order — rather than
// `createdAt`, which for a Draft is when the idempotency key was claimed. The
// two are usually milliseconds apart and occasionally are not, and a report
// that silently counts abandoned checkouts is worse than no report.
//
// Not covered by {status, createdAt} above: that index leads with status, so a
// date range across every live status cannot use it. Same caveat as every
// other index in this file — Mongoose only ever calls createIndex, so changing
// this later needs a manual dropIndex.
orderSchema.index({ placedAt: -1 });
// /my-orders.
orderSchema.index({ userId: 1, createdAt: -1 });
// claimGuestOrders, which runs from the session.create hook on *every* sign-in.
// All three are equality predicates, so this is ordered by selectivity; without
// it the claim scans the whole collection, and that cost grows with every order
// ever placed.
//
// NOTE: there is deliberately no { orderNumber, phoneKey } index. /track always
// supplies both, but orderNumber is unique, so its own index already resolves
// the lookup to a single document — the phone is a predicate that document is
// then checked against, not something an index has to narrow. Mongoose only
// ever calls createIndex, so a database that already built that index keeps it
// until a one-off db.orders.dropIndex("orderNumber_1_phoneKey_1").
orderSchema.index({ guestEmail: 1, userId: 1, customerDeletedAt: 1 });
// countCouponUses, at checkout and on the admin's coupon list. Sparse because
// most orders carry no coupon and have no business in this index.
orderSchema.index({ "discount.couponId": 1 }, { sparse: true });

// Hot-reload guard — without it dev throws OverwriteModelError.
// NOTE: this also means schema edits don't take effect until the dev server
// restarts, since the already-registered model is returned as-is.
const Order = defineModel<IOrder>("Order", orderSchema);

export default Order;
