"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ACCOUNT_NOT_LINKED,
  oauthErrorMessage,
} from "@/features/auth/lib/oauth-errors";

/** Marks a return from a Google attempt that started in the account popup. */
export const GOOGLE_RETURN_PARAM = "auth=google";

/**
 * Reads the error Google's callback leaves on a page that started the attempt
 * from the account popup (see GoogleButton's errorCallbackURL), then removes
 * it from the address.
 *
 * An email that already has a password account is refused: `onRefused` is
 * called so the page can reopen the popup on log in, and the returned message
 * goes to the popup. Any other failure is a toast, since there is nothing in
 * the popup to correct; a cancelled consent screen is silent.
 *
 * Call it after the effect that restores the typed form, so the popup can be
 * opened with the restored email.
 */
export function useGoogleRefusal(onRefused: () => void): string | null {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth") !== "google" || !params.has("error")) return;

    const code = params.get("error");
    const text = oauthErrorMessage(code);
    router.replace(window.location.pathname);

    if (!text) return;
    if (code === ACCOUNT_NOT_LINKED) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of the address on arrival, by design
      setMessage(text);
      onRefused();
    } else {
      toast.error(text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  return message;
}
