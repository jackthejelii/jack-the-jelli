import type {
  OrderStatus,
  PaymentStatus,
} from "@/features/orders/lib/order-status";
import type { DeliveryZone } from "@/features/checkout/lib/delivery";
import type { AppliedDiscount } from "@/features/checkout/lib/discount";
import type { PreorderDue } from "@/features/checkout/lib/preorder";

/**
 * Serializable order shapes for client components.
 *
 * Mongoose documents don't survive the server/client boundary (§6.3) — `_id`
 * and `Date` both break — so every query maps through `toOrderDTO` in
 * features/orders/lib/orders.ts. Kept in its own file, free of any Mongoose
 * import, so a client component can pull the types without the driver
 * following them in.
 */

/** Present on pre-orders only; its absence is what a normal order looks like. */
export interface PreorderDTO {
  /** ISO string: the day we promised delivery by. */
  promisedAt: string;
  /** "later" once the order is delivered, cancelled or returned. */
  due: PreorderDue;
}

export interface OrderItemDTO {
  /** Provenance only. Nothing on an order screen renders from the live product. */
  productId: string;
  /** Which colourway — what a cancel restores stock to. Not rendered. */
  variantId: string;
  name: string;
  /** The colour as it was named at purchase. Snapshotted, like every field here. */
  color: string;
  sku: string;
  slug: string;
  price: number;
  qty: number;
  lineTotal: number;
  thumbnail?: string;
}

export interface ShippingAddressDTO {
  fullName: string;
  phone: string;
  division: string;
  district: string;
  thana: string;
  street: string;
  notes?: string;
}

export interface OrderStatusEntryDTO {
  status: OrderStatus;
  /** ISO string. */
  at: string;
  note?: string;
}

/**
 * Where the order came from. The raw Meta/Google click IDs stay on the server
 * (they exist for the Conversions API) — the DTO only says whether there was
 * one, which is all the admin "Source" panel shows.
 */
export interface OrderAttributionDTO {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  metaClick: boolean;
  googleClick: boolean;
  landingPage?: string;
  referrer?: string;
  /** ISO string. */
  capturedAt?: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  userId?: string;
  /**
   * The account behind this order was hard-deleted. The snapshot below is
   * untouched and stays the record for returns and courier disputes.
   */
  customerDeleted: boolean;
  guestEmail?: string;
  shippingAddress: ShippingAddressDTO;
  deliveryZone: DeliveryZone;
  items: OrderItemDTO[];
  /** Products only, before any discount. */
  subtotal: number;
  /** Absent when none applied, and on orders older than discounts. */
  discount?: AppliedDiscount;
  preorder?: PreorderDTO;
  deliveryFee: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  placedAt?: string;
  confirmedAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  returnedAt?: string;
  paymentUpdatedAt?: string;
  statusHistory: OrderStatusEntryDTO[];
  createdAt: string;
  updatedAt: string;
}

/**
 * The admin order page's view. Campaign tags are back-office information, so
 * they ride only on this type — customer-facing reads (/checkout/success,
 * /track, /register, /my-orders) return a plain OrderDTO without them.
 */
export interface AdminOrderDTO extends OrderDTO {
  /** Absent on direct orders and on orders placed before it was recorded. */
  attribution?: OrderAttributionDTO;
  /** The units were already given back, by a cancel or a restocking return. */
  stockReturned: boolean;
}

/** Everything the admin list and /my-orders row need, and nothing more. */
export interface OrderSummaryDTO {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  /** See OrderDTO — the name and phone above are the snapshot, not the account. */
  customerDeleted: boolean;
  itemCount: number;
  preorder?: PreorderDTO;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
}
