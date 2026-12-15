/**
 * Hands the just-registered address from /register to /verify-email without
 * putting it in the URL. A query string is recorded by analytics (GA4's own
 * history listener sends a page_view for every client-side navigation), so a
 * customer's email must never travel there.
 *
 * sessionStorage is per tab and gone when the tab closes, which matches the
 * hand-off: register, then land on the notice in the same tab. Anyone who
 * opens /verify-email any other way gets the empty-field fallback.
 */
const KEY = "jtj_pending_verification_email";

export function rememberPendingVerificationEmail(email: string): void {
  try {
    sessionStorage.setItem(KEY, email);
  } catch {
    // Storage blocked: the notice falls back to asking for the address.
  }
}

export function readPendingVerificationEmail(): string | null {
  try {
    return sessionStorage.getItem(KEY) || null;
  } catch {
    return null;
  }
}

export function clearPendingVerificationEmail(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
