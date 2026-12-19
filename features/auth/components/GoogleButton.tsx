"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { toConnectionError } from "@/features/auth/lib/connection-error";
import { useIsInAppBrowser } from "@/features/auth/lib/in-app-browser";
import { withRedirect } from "@/features/auth/lib/redirect";

interface GoogleButtonProps {
  /** Already narrowed by safeRedirectPath — Better Auth rejects off-origin. */
  callbackURL?: string;
  /** Where a failed attempt lands. Defaults to the login page. */
  errorCallbackURL?: string;
  /** Called just before leaving for Google. */
  onBeforeRedirect?: () => void;
}

export default function GoogleButton({
  callbackURL = "/",
  errorCallbackURL,
  onBeforeRedirect,
}: GoogleButtonProps) {
  const inAppBrowser = useIsInAppBrowser();
  const [isPending, setIsPending] = useState(false);

  async function handleClick() {
    setIsPending(true);
    onBeforeRedirect?.();
    // On success the browser is already on its way to Google, so the button
    // stays disabled. Failures on Google's side come back later through
    // errorCallbackURL with ?error=<code>; only a failure to start the
    // redirect (offline, rate limited) is reported here.
    const { error } = await authClient.signIn
      .social({
        provider: "google",
        callbackURL,
        errorCallbackURL:
          errorCallbackURL ?? withRedirect("/login", callbackURL),
      })
      .catch(toConnectionError);

    if (error) {
      setIsPending(false);
      toast.error(
        error.status === 429
          ? "Too many attempts. Wait a moment and try again."
          : (error.message ?? "Couldn't start Google login. Try again."),
      );
    }
  }

  if (inAppBrowser) {
    return (
      <p className="border-border font-plain border px-4 py-3 text-sm leading-relaxed text-white/75">
        To continue with Google, open this site in Chrome or Safari. Google
        doesn&apos;t work inside this app&apos;s browser.
      </p>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      onClick={handleClick}
      className="border-border hover:border-foreground font-plain focus-visible:outline-ring h-14 w-full gap-3 rounded-none bg-transparent text-[11px] font-semibold tracking-[0.12em] uppercase hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.47c-.28 1.5-1.13 2.78-2.41 3.63v3.02h3.9c2.28-2.1 3.6-5.19 3.6-8.84Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.9-3.02c-1.08.73-2.46 1.15-4.05 1.15-3.11 0-5.75-2.1-6.69-4.92H1.28v3.11C3.26 21.3 7.31 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.31 14.31A7.2 7.2 0 0 1 4.93 12c0-.8.14-1.58.38-2.31V6.58H1.28A11.95 11.95 0 0 0 0 12c0 1.93.46 3.76 1.28 5.42l4.03-3.11Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.77c1.76 0 3.34.6 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.28 6.58l4.03 3.11C6.25 6.87 8.89 4.77 12 4.77Z"
        />
      </svg>
      {isPending ? "Redirecting…" : "Continue with Google"}
    </Button>
  );
}
