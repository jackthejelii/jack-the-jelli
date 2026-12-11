import { Suspense } from "react";
import MaintenanceGate, {
  maintenanceMetadata,
} from "@/components/layout/MaintenanceGate";
import CartSessionSync from "@/features/cart/components/CartSessionSync";
import CartSheet from "@/features/cart/components/CartSheet";
import { getSettings } from "@/lib/settings";

export const generateMetadata = maintenanceMetadata;

/**
 * The homepage's route group. Separate from (storefront) because the homepage
 * draws its own nav and footer (features/homepage/components/Homepage.tsx);
 * inside (storefront) the shared NavBar and Footer would stack on top of them.
 *
 * What it keeps from the storefront layout:
 *  - the maintenance gate, so `/` closes with the rest of the shop;
 *  - the cart sheet and session sync that NavBar normally mounts, so the
 *    cart button in the homepage's hero opens the same drawer.
 */
export default async function HomeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { freeDeliveryThreshold } = await getSettings();

  return (
    <MaintenanceGate>
      {/* Turns on the chrome theme so the portalled cart sheet and account
          menu match the page — see app/globals.css. */}
      <div className="theme-chrome contents" />
      <main className="flex-1">{children}</main>
      <Suspense fallback={null}>
        <CartSheet freeDeliveryThreshold={freeDeliveryThreshold} />
      </Suspense>
      <Suspense fallback={null}>
        <CartSessionSync />
      </Suspense>
    </MaintenanceGate>
  );
}
