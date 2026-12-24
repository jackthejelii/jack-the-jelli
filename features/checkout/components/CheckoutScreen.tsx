import Link from "next/link";
import { ObjectId } from "mongodb";
import MessageScreen, {
  messageScreenActionClass,
} from "@/components/layout/MessageScreen";
import CheckoutView from "@/features/checkout/components/CheckoutView";
import type { PreorderPiece } from "@/features/checkout/lib/preorder-piece";
import { getSession } from "@/lib/auth-guard";
import {
  getMemberDiscountPercent,
  getSettings,
  toDeliveryRates,
} from "@/lib/settings";
import { getUsersCollection } from "@/lib/users";

/**
 * What /checkout and /checkout/pre-order/[variantId] both render: the same
 * form, filled in from the account, over the cart or over one pre-order piece.
 *
 * Being signed in prefills the form and earns the member discount. `phone`
 * comes from the `user` collection directly because it's a Better Auth
 * additionalField, and the session payload isn't where it's authoritative.
 */
export default async function CheckoutScreen({
  preorder,
}: {
  preorder?: PreorderPiece;
}) {
  const settings = await getSettings();

  // The courteous half of "orders are paused": the shopper is told before
  // filling in an address, rather than after pressing the button. The half
  // that actually stops an order is in `placeOrder`, which refuses the same
  // request whether or not this screen was ever rendered — a tab opened
  // before the switch was flipped still holds a live form.
  //
  // The cart is deliberately left alone. Pausing orders is a temporary state,
  // and emptying someone's basket over it would cost the shop the sale it is
  // trying to defer.
  if (settings.ordersPaused) {
    return (
      <MessageScreen
        title="We're not taking orders right now"
        description={settings.ordersPausedMessage}
        actions={
          <Link href="/collection" className={messageScreenActionClass}>
            Keep Browsing
          </Link>
        }
      />
    );
  }

  const session = await getSession();

  let phone: string | undefined;
  if (session && ObjectId.isValid(session.user.id)) {
    const users = await getUsersCollection();
    const user = await users.findOne({ _id: new ObjectId(session.user.id) });
    phone = user?.phone;
  }

  return (
    <CheckoutView
      defaults={{
        fullName: session?.user.name,
        email: session?.user.email,
        phone,
      }}
      rates={toDeliveryRates(settings)}
      memberPercent={getMemberDiscountPercent(settings)}
      isMember={Boolean(session)}
      preorder={preorder}
    />
  );
}
