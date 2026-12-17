"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import EmailCodeForm from "@/features/auth/components/EmailCodeForm";
import EmailLoginForm from "@/features/auth/components/EmailLoginForm";
import GoogleButton from "@/features/auth/components/GoogleButton";
import { finishSignIn } from "@/features/auth/lib/finish-sign-in";
import { withRedirect } from "@/features/auth/lib/redirect";
import {
  AuthDivider,
  AuthFooterRow,
  AuthHeader,
  authBodyClassName,
  authLabelLinkClassName,
  authMutedLabelClassName,
} from "@/features/auth/components/auth-ui";

/**
 * Codes Better Auth's OAuth callback appends to errorCallbackURL, plus the
 * ones Google itself sends back. Anything unmapped falls through to the
 * generic message rather than surfacing a raw snake_case code.
 *
 * `account_not_linked` deliberately does NOT offer to connect Google:
 * account.accountLinking is disabled in lib/auth.ts (§3.2), so there is no
 * flow — implicit or manual — that would attach the provider afterwards.
 */
const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  account_not_linked:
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

function oauthErrorMessage(code: string | undefined) {
  if (!code || OAUTH_CANCELLED.has(code)) return null;
  return (
    OAUTH_ERROR_MESSAGES[code] ??
    "Logging in with Google failed. Please try again."
  );
}

interface LoginFormProps {
  oauthError?: string;
  redirectTo: string;
  passwordReset?: boolean;
}

export default function LoginForm({
  oauthError,
  redirectTo,
  passwordReset,
}: LoginFormProps) {
  const router = useRouter();
  const [pendingCode, setPendingCode] = useState<{
    email: string;
    password: string;
    sendError: string | null;
  } | null>(null);
  const oauthMessage = oauthErrorMessage(oauthError);

  // Next keeps a page you navigated away from mounted but hidden, and runs its
  // effect cleanups. Without this, logging out later and coming back here
  // would show the old code step.
  useEffect(() => () => setPendingCode(null), []);

  if (pendingCode) {
    return (
      <div className="flex w-full max-w-md flex-col gap-8">
        <AuthHeader title="Check your email">
          <p className={authBodyClassName}>
            Verify your email once to finish logging in.
          </p>
        </AuthHeader>
        <EmailCodeForm
          email={pendingCode.email}
          password={pendingCode.password}
          initialError={pendingCode.sendError}
          onVerified={() => finishSignIn(router, redirectTo)}
          onChangeEmail={() => setPendingCode(null)}
        />
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-10">
      <AuthHeader title="Log in">
        {passwordReset && !oauthMessage && (
          <p className={authBodyClassName} aria-live="polite">
            Password updated. Log in with your new password.
          </p>
        )}
      </AuthHeader>

      <div className="flex flex-col gap-5">
        <EmailLoginForm
          initialError={oauthMessage}
          onLoggedIn={() => finishSignIn(router, redirectTo)}
          onUnverified={(email, password, sendError) =>
            setPendingCode({ email, password, sendError })
          }
        />

        <AuthDivider />

        <GoogleButton callbackURL={redirectTo} />
      </div>

      <AuthFooterRow>
        <span className={authMutedLabelClassName}>
          Don&apos;t have an account?
        </span>
        <Link
          href={withRedirect("/register", redirectTo)}
          className={authLabelLinkClassName}
        >
          Create one
        </Link>
      </AuthFooterRow>
    </div>
  );
}
