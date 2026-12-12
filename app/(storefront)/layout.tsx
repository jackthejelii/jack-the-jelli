import { Suspense } from "react";
import NavBar from "@/components/layout/NavBar";
import PageFade from "@/components/layout/PageFade";
import MaintenanceGate, {
  maintenanceMetadata,
} from "@/components/layout/MaintenanceGate";
import Footer from "@/features/homepage/components/Footer";

// The gate and its noindex metadata live in components/layout/MaintenanceGate
// so the homepage's own (home) group can share them.
export const generateMetadata = maintenanceMetadata;

/**
 * Chrome shared by every storefront route. It lives here rather than inside
 * each page for two reasons: the nav survives client navigations instead of
 * remounting, and it stays on screen while `loading.tsx` or `error.tsx` is in
 * control — a page-level NavBar disappears the moment either takes over.
 *
 * The route group keeps `/admin` out without changing any URL.
 */
export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // The gate wraps the chrome as well as the page. A notice with a working
    // nav bar and a cart button over it would be inviting the visitor to do
    // the one thing the shop has just said it cannot do.
    <MaintenanceGate>
      {/* Turns on the chrome theme (tokens + portals) — see app/globals.css. */}
      <div className="theme-chrome contents" />
      <NavBar />
      {/* Inside <main>, not around it: the fade wrapper remounts on every route
          change, and the landmark itself has to stay put. */}
      <main className="flex-1">
        {/* PageFade keys on usePathname, and for a dynamic segment the pathname
            is not known until the request arrives — so under Cache Components
            it cannot sit in the prerendered shell. The boundary is here rather
            than inside PageFade so the <main> landmark and the footer below it
            still ship in the static shell. Each route's own loading.tsx
            provides the real fallback; null is what shows in the gap before
            one takes over. */}
        <Suspense fallback={null}>
          <PageFade>{children}</PageFade>
        </Suspense>
      </main>
      <Footer />
    </MaintenanceGate>
  );
}
