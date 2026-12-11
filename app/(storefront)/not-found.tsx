import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import MessageScreen, {
  messageScreenCtaClass,
  messageScreenOutlineClass,
} from "@/components/layout/MessageScreen";

/**
 * Catches `notFound()` from any storefront route without a closer boundary —
 * today that's my-orders/[orderNumber]. Sitting inside (storefront)/layout.tsx
 * means the nav and footer survive, so the visitor can carry on shopping
 * instead of dead-ending.
 *
 * Unmatched URLs never reach here; those are handled by the root
 * app/not-found.tsx.
 */
export default function StorefrontNotFound() {
  return (
    <MessageScreen
      variant="chrome"
      display="404"
      eyebrow="Page not found"
      title="We can't find that page"
      description="The address may be incomplete, or what you're looking for may have moved."
      actions={
        <>
          <Link href="/collection" className={messageScreenCtaClass}>
            Browse The Collection
            <ArrowUpRight
              className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </Link>
          <Link href="/" className={messageScreenOutlineClass}>
            Return Home
          </Link>
        </>
      }
    />
  );
}
