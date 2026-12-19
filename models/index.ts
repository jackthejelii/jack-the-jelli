// Import every model from here so refs like `ref: "Category"` always resolve,
// whatever order the consuming module happens to pull them in.
import Cart from "./Cart";
import Category from "./Category";
import Contact from "./Contact";
import Coupon from "./Coupon";
import Order from "./Order";
import Product from "./Product";
import Settings from "./Settings";

export { Cart, Category, Contact, Coupon, Order, Product, Settings };
export type { ICart, ICartItem } from "./Cart";
export type { ICategory } from "./Category";
export type { IContact } from "./Contact";
export type { ICoupon } from "./Coupon";
export type {
  IOrder,
  IOrderDiscount,
  IOrderItem,
  IOrderStatusEntry,
  IShippingAddress,
} from "./Order";
export type {
  IProduct,
  IProductImage,
  IProductVariant,
  ProductStatus,
} from "./Product";
export { PRODUCT_STATUSES } from "./Product";
export type { ISettings } from "./Settings";
export { SETTINGS_DOC_ID } from "./Settings";
