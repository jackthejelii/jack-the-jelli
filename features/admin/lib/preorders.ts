import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Order, type IOrder } from "@/models";
import { toPreorderDTO } from "@/features/orders/lib/orders";
import type { OrderStatus } from "@/features/orders/lib/order-status";
import type { PreorderDTO } from "@/features/orders/lib/order-types";

// Server-only: pulls in Mongoose. Read live, like the dispatch queue: this is a
// list someone works from.

/** Placed, and not yet shipped, cancelled or returned. */
const OPEN_PREORDERS: {
  status: { $in: OrderStatus[] };
  isPreorder: boolean;
} = {
  status: { $in: ["Pending", "Confirmed"] },
  isPreorder: true,
};

export interface PreorderGroupOrder {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  qty: number;
  /** ISO string. */
  placedAt: string;
  preorder: PreorderDTO;
}

/** One product in one colour, with every open pre-order for it. */
export interface PreorderGroup {
  variantId: string;
  name: string;
  color: string;
  thumbnail?: string;
  units: number;
  /** Earliest promised date first. */
  orders: PreorderGroupOrder[];
}

/** Every colour with open pre-orders, most units first. */
export async function getOpenPreorders(): Promise<PreorderGroup[]> {
  await connectDB();

  const orders = await Order.find(OPEN_PREORDERS)
    .select(
      "orderNumber items shippingAddress status isPreorder promisedDeliveryAt placedAt createdAt",
    )
    .sort({ promisedDeliveryAt: 1, createdAt: 1 })
    .lean<IOrder[]>();

  const groups = new Map<string, PreorderGroup>();
  for (const order of orders) {
    const preorder = toPreorderDTO(order);
    // A pre-order always has exactly one line.
    const line = order.items.at(0);
    if (!preorder || !line) continue;

    const variantId = String(line.variantId);
    const group = groups.get(variantId) ?? {
      variantId,
      name: line.name,
      color: line.color,
      thumbnail: line.thumbnail,
      units: 0,
      orders: [],
    };
    group.units += line.qty;
    group.orders.push({
      orderNumber: order.orderNumber,
      customerName: order.shippingAddress.fullName,
      customerPhone: order.shippingAddress.phone,
      qty: line.qty,
      placedAt: (order.placedAt ?? order.createdAt ?? new Date()).toISOString(),
      preorder,
    });
    groups.set(variantId, group);
  }

  return [...groups.values()].sort((a, b) => b.units - a.units);
}

/** Open pre-order units per colour of one product, keyed by variant id. */
export async function getOpenPreorderUnits(
  productId: string,
): Promise<Record<string, number>> {
  if (!Types.ObjectId.isValid(productId)) return {};

  await connectDB();

  const rows = await Order.aggregate<{ _id: Types.ObjectId; units: number }>([
    {
      $match: {
        ...OPEN_PREORDERS,
        "items.product": new Types.ObjectId(productId),
      },
    },
    { $unwind: "$items" },
    { $group: { _id: "$items.variantId", units: { $sum: "$items.qty" } } },
  ]);
  return Object.fromEntries(rows.map((row) => [String(row._id), row.units]));
}
