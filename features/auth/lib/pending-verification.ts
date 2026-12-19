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

/**
 * The password typed at sign-up, which has to go with the code (see
 * beforeEmailVerification in lib/auth.ts). Memory only, never storage: it
 * survives the move from /register to /verify-email, and after a reload the
 * code form simply asks for it.
 */
let pendingPassword: { email: string; password: string } | null = null;

const KEY = "jtj_pending_verification_email";

export function rememberPendingVerificationEmail(
  email: string,
  password?: string,
): void {
  pendingPassword = password ? { email, password } : null;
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

/** Undefined when this page load never saw a sign-up for `email`. */
export function readPendingPassword(email: string): string | undefined {
  return pendingPassword?.email === email
    ? pendingPassword.password
    : undefined;
}

export function clearPendingVerificationEmail(): void {
  pendingPassword = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
