import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import MessageScreen, {
  messageScreenCtaClass,
} from "@/components/layout/MessageScreen";
import { getSettings, isStorefrontClosed } from "@/lib/settings";

/**
 * Shared by app/(storefront)/layout.tsx and app/(home)/layout.tsx — the
 * homepage lives in its own route group (it brings its own nav and footer),
 * and both groups must close together when the shop does.
 */

/**
 * While the shop is closed, tell crawlers not to keep the notice.
 *
 * A layout's metadata is merged into every page beneath it, and a page that
 * declares its own `robots` still wins — `/checkout` does, and already says
 * noindex, so nothing is lost there. This is a best effort, not a guarantee:
 * see the note on the status code in MaintenanceGate below.
 */
export async function maintenanceMetadata(): Promise<Metadata> {
  return isStorefrontClosed(await getSettings())
    ? { robots: { index: false, follow: false } }
    : {};
}

/**
 * The storefront, closed.
 *
 * Two things about how this is arranged are deliberate and easy to undo by
 * accident.
 *
 * **The settings read does not make the storefront dynamic.** `getSettings()`
 * is a `"use cache"` function, and a cached read stays prerenderable — so when
 * maintenance is off, which is all but a few hours of the shop's life, this
 * component resolves during the prerender and every storefront page keeps the
 * static shell it had before the gate existed.
 *
 * **The session read happens only inside the maintenance branch.** Letting the
 * shop's own people through requires knowing who is asking, and that is a
 * request-time read that cannot be prerendered. Asking it unconditionally —
 * one `isAdmin()` at the top of this function — would have cost every visitor
 * the static shell in order to serve a bypass that matters on the rare day the
 * switch is on. So the cheap cached question is asked first, and the expensive
 * dynamic one only when the answer makes it relevant.
 *
 * The security property is the same one `app/admin/layout.tsx` documents:
 * `children` is passed in as a prop but *rendered* here, after the await, and
 * React does not render an element merely because it was constructed. Nothing
 * beneath this runs while the gate is deciding. What it protects is different
 * though — this is a courtesy, not a boundary. `placeOrder` and `lookupOrder`
 * refuse on their own, because they are public HTTP endpoints that a stale tab
 * can still reach without this layout ever running.
 */
export default async function MaintenanceGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSettings();
  // Always open under the local dev server — see isStorefrontClosed.
  if (!isStorefrontClosed(settings)) return <>{children}</>;
  const { maintenanceMessage } = settings;

  return (
    <Suspense fallback={null}>
      <MaintenanceNotice message={maintenanceMessage}>
        {children}
      </MaintenanceNotice>
    </Suspense>
  );
}

async function MaintenanceNotice({
  children,
  message,
}: {
  children: React.ReactNode;
  message: string;
}) {
  // Admins see the real shop, so the person who closed it can check their work
  // before reopening. Everyone else gets the notice.
  //
  // Imported here, not at the top: a static import puts Better Auth (~1 MB) in
  // the module graph of every public page, for a check only a closed shop makes.
  const { isAdmin } = await import("@/lib/auth-guard");
  if (await isAdmin()) return <>{children}</>;

  return (
    <>
      {/* The notice replaces the layout, theme marker included, so it brings
          its own — see the CHROME THEME block in app/globals.css. */}
      <div className="theme-chrome contents" />
      <MessageScreen
        standalone
        title="We're closed for a moment"
        description={message}
        actions={
          <Link href="/track" className={messageScreenCtaClass}>
            Track An Order
          </Link>
        }
      />
    </>
  );
}
