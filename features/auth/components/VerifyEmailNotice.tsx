"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { toConnectionError } from "@/features/auth/lib/connection-error";
import {
  AuthFooterRow,
  AuthHeader,
  CtaArrow,
  authAlertClassName,
  authBodyClassName,
  authCtaClassName,
  authInputClassName,
  authLabelClassName,
  authLabelLinkClassName,
  authLinkClassName,
} from "@/features/auth/components/auth-ui";
import {
  clearPendingVerificationEmail,
  readPendingVerificationEmail,
} from "@/features/auth/lib/pending-verification";

/**
 * Better Auth redirects here with `?error=<BASE_ERROR_CODES key>` when the
 * verify-email endpoint rejects a token. Only these three are reachable —
 * anything else falls back to the generic copy rather than showing a raw code.
 */
const VERIFY_ERRORS: Record<string, { heading: string; body: string }> = {
  TOKEN_EXPIRED: {
    heading: "Link Expired",
    body: "Verification links are valid for one hour. Enter your email and we'll send a fresh one.",
  },
  INVALID_TOKEN: {
    heading: "Invalid Link",
    body: "That link is malformed or has already been used. Enter your email to get a new one.",
  },
  USER_NOT_FOUND: {
    heading: "Account Not Found",
    body: "We couldn't find an account for that link. It may have been removed. Create a new account to continue.",
  },
};

// sessionStorage never changes under us, so there is nothing to subscribe to.
// The server snapshot is null: the address only ever exists in this tab.
const subscribeNever = () => () => {};
const noStoredEmail = () => null;

const GENERIC_ERROR = {
  heading: "Verification Failed",
  body: "We couldn't verify that link. Enter your email and we'll send a new one.",
};

interface VerifyEmailNoticeProps {
  /** The signed-in user's address, when there is a session. */
  email?: string;
  error?: string;
  verified: boolean;
  /** An order was attached to this account during sign-up. Copy only. */
  claimed?: boolean;
}

export default function VerifyEmailNotice({
  email: sessionEmail,
  error,
  verified,
  claimed = false,
}: VerifyEmailNoticeProps) {
  // RegisterForm leaves the new address in sessionStorage rather than the URL.
  // Opened any other way (a new tab, a bookmark) there is none, and the form
  // below asks for it instead.
  const storedEmail = useSyncExternalStore(
    subscribeNever,
    readPendingVerificationEmail,
    noStoredEmail,
  );
  const initialEmail = sessionEmail ?? storedEmail ?? undefined;
  // null until typed in, so the field shows the known address by default.
  const [typedEmail, setTypedEmail] = useState<string | null>(null);
  const email = typedEmail ?? initialEmail ?? "";
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (verified) clearPendingVerificationEmail();
  }, [verified]);
  const [isPending, setIsPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleResend(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) {
      setFormError("Enter your email to resend the link.");
      return;
    }
    setIsPending(true);
    setFormError(null);

    const { error: resendError } = await authClient
      .sendVerificationEmail({
        email: email.trim(),
        callbackURL: "/verify-email",
      })
      .catch(toConnectionError);

    setIsPending(false);

    if (resendError) {
      setFormError(
        resendError.message ??
          "Couldn't resend the email. Check your connection and try again.",
      );
      return;
    }

    setSent(true);
  }

  if (verified) {
    return (
      <div className="flex w-full max-w-md flex-col gap-10">
        <AuthHeader title="Email verified">
          <p className={authBodyClassName}>
            {claimed
              ? "Your account is ready, and your order is waiting inside it."
              : "Your account is ready. Welcome to Jack The Jelli."}
          </p>
        </AuthHeader>
        {/* Someone who just verified in order to keep an order should land on
            the order, not on the homepage. */}
        <Link href={claimed ? "/my-orders" : "/"} className={authCtaClassName}>
          {claimed ? "View My Orders" : "Continue Shopping"}
          <CtaArrow />
        </Link>
      </div>
    );
  }

  const failure = error ? (VERIFY_ERRORS[error] ?? GENERIC_ERROR) : null;

  return (
    <div className="flex w-full max-w-md flex-col gap-10">
      <AuthHeader title={failure ? failure.heading : "Check your email"}>
        <p className={authBodyClassName}>
          {failure
            ? failure.body
            : initialEmail
              ? `We sent a verification link to ${initialEmail}. Click it to activate your account.`
              : "We sent a verification link to your email. Click it to activate your account."}
        </p>

        {claimed && !failure && (
          <p className="font-plain text-on-surface-variant text-sm">
            Your order is already attached. It will be under My Orders as soon
            as you verify.
          </p>
        )}
      </AuthHeader>

      {sent ? (
        <p className={authBodyClassName} aria-live="polite">
          Verification email sent. Check your inbox.
        </p>
      ) : (
        <form
          method="post"
          onSubmit={handleResend}
          className="flex flex-col gap-5"
        >
          {(failure || !initialEmail) && (
            <Field>
              <FieldLabel htmlFor="resend-email" className={authLabelClassName}>
                Email
              </FieldLabel>
              <Input
                id="resend-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setTypedEmail(event.target.value)}
                placeholder="rafiq@example.com"
                className={authInputClassName}
              />
            </Field>
          )}
          {formError && (
            <p role="alert" className={authAlertClassName}>
              {formError}
            </p>
          )}
          <button
            type="submit"
            disabled={isPending}
            className={authCtaClassName}
          >
            {isPending ? "Sending…" : "Resend Verification Email"}
            <CtaArrow />
          </button>
        </form>
      )}

      {/* Registering with an address that already has an account returns a
          success response and sends nothing — Better Auth does that on purpose
          so sign-up can't be used to probe which emails are registered. That
          leaves this screen as the dead end unless it says so. */}
      {!failure && (
        <p className={authBodyClassName}>
          Nothing arriving? This address may already have an account:{" "}
          <Link href="/login" className={authLinkClassName}>
            log in
          </Link>{" "}
          or{" "}
          <Link href="/forgot-password" className={authLinkClassName}>
            reset your password
          </Link>
          .
        </p>
      )}

      <AuthFooterRow>
        <Link href="/login" className={authLabelLinkClassName}>
          Back to log in
        </Link>
      </AuthFooterRow>
    </div>
  );
}
