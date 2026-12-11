import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import MessageScreen, {
  messageScreenCtaClass,
  messageScreenOutlineClass,
} from "@/components/layout/MessageScreen";

/**
 * The app-wide 404. Besides catching any `notFound()` that escapes every
 * scoped boundary, Next routes *all* unmatched URLs here — that is the whole
 * reason this file exists, and why a mistyped address no longer lands on the
 * framework's unstyled default.
 *
 * It renders inside app/layout.tsx alone, so there is no nav or footer to
 * inherit; `standalone` supplies the brand mark and fills the viewport, and
 * the chrome variant brings its own theme marker. Deliberately worded
 * differently from the storefront 404 so it's obvious which boundary fired.
 *
 * Do not add an app/loading.tsx — a root Suspense boundary would flush the
 * response before this resolves and downgrade the 404 to a 200.
 */
export default function NotFound() {
  return (
    <MessageScreen
      variant="chrome"
      standalone
      display="404"
      eyebrow="Page not found"
      title="This page doesn't exist"
      description="The address may be incomplete, or the page may have been retired."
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
