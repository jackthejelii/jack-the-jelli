/**
 * Codes Better Auth's OAuth callback appends to errorCallbackURL, plus the
 * ones Google itself sends back. Anything unmapped falls through to the
 * generic message rather than surfacing a raw snake_case code.
 *
 * `account_not_linked` deliberately does NOT offer to connect Google:
 * account.accountLinking is disabled in lib/auth.ts (§3.2), so there is no
 * flow — implicit or manual — that would attach the provider afterwards.
 */
export const ACCOUNT_NOT_LINKED = "account_not_linked";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  [ACCOUNT_NOT_LINKED]:
    "This email is already registered with a password. Log in with your email and password instead.",
  email_not_found:
    "Google didn't share an email address for that account. Log in with your email and password instead.",
  signup_disabled: "New accounts can't be created with Google right now.",
  invalid_code:
    "Logging in with Google expired before it completed. Try again.",
  no_code: "Logging in with Google expired before it completed. Try again.",
  unable_to_get_user_info:
    "We couldn't read your Google profile. Try again in a moment.",
  unable_to_create_user:
    "We couldn't create your account. Try again in a moment.",
  unable_to_create_session:
    "We couldn't start your session. Try again in a moment.",
  internal_server_error: "Something went wrong on our end. Try again.",
};

// Google's own code for "user pressed Cancel on the consent screen". Not a
// failure — showing it in red accuses the user of breaking something they
// chose to do.
const OAUTH_CANCELLED = new Set(["access_denied", "user_cancelled_login"]);

export function oauthErrorMessage(code: string | undefined | null) {
  if (!code || OAUTH_CANCELLED.has(code)) return null;
  return (
    OAUTH_ERROR_MESSAGES[code] ??
    "Logging in with Google failed. Please try again."
  );
}
