"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { toConnectionError } from "@/features/auth/lib/connection-error";
import GoogleButton from "@/features/auth/components/GoogleButton";
import { loginSchema } from "@/features/auth/lib/auth-schema";
import {
  AuthDivider,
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
  authMutedLabelClassName,
} from "@/features/auth/components/auth-ui";

type FieldErrors = Partial<Record<"email" | "password", string>>;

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

const ADMIN_PATH = /^\/admin(?:[/?#]|$)/;

function isAdminPath(path: string) {
  return ADMIN_PATH.test(path);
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
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(() =>
    oauthErrorMessage(oauthError),
  );
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resendState, setResendState] = useState<"idle" | "pending" | "sent">(
    "idle",
  );
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setUnverifiedEmail(null);
    setResendState("idle");

    const formData = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    if (!parsed.success) {
      const fieldErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setIsPending(true);

    const { error } = await authClient.signIn
      .email({
        email: parsed.data.email,
        password: parsed.data.password,
      })
      .catch(toConnectionError);

    if (error) {
      setIsPending(false);
      if (error.code === "EMAIL_NOT_VERIFIED") {
        setUnverifiedEmail(parsed.data.email);
        setFormError(
          "Verify your email before logging in. Check your inbox for the link we sent when you registered.",
        );
        return;
      }
      if (error.code === "INVALID_EMAIL_OR_PASSWORD") {
        // Better Auth returns the same code whether the address is unknown or
        // the password is wrong, so the message must stay ambiguous too —
        // splitting it would turn this form into an account-existence oracle.
        setFormError("That email and password don't match an account.");
        return;
      }
      if (error.status === 429) {
        setFormError("Too many attempts. Wait a moment and try again.");
        return;
      }
      setFormError(error.message ?? "Log in failed. Please try again.");
      return;
    }

    // /admin gets a full document load. A soft navigation would carry the
    // Meta Pixel and gtag.js loaded on this (tracked) page into the whole
    // admin session, where ?q= search URLs hold customer phones and emails.
    // redirectTo is already narrowed to a same-origin path by
    // safeRedirectPath, so assign() can't become an open redirect.
    // The button stays disabled until the new document replaces this one,
    // so a second click can't start another sign-in mid-load.
    if (isAdminPath(redirectTo)) {
      window.location.assign(redirectTo);
      return;
    }
    setIsPending(false);
    router.push(redirectTo);
    router.refresh();
  }

  async function handleResend() {
    if (!unverifiedEmail) return;
    setResendState("pending");
    const { error } = await authClient
      .sendVerificationEmail({
        email: unverifiedEmail,
        callbackURL: "/verify-email",
      })
      .catch(toConnectionError);
    if (error) {
      setResendState("idle");
      setFormError(
        error.message ??
          "Couldn't resend the email. Check your connection and try again.",
      );
      return;
    }
    setResendState("sent");
  }

  return (
    <form
      // Before hydration a click submits natively, and the default GET would
      // put every field, passwords included, into the URL (and analytics).
      method="post"
      onSubmit={handleSubmit}
      className="flex w-full max-w-md flex-col gap-10"
    >
      <AuthHeader title="Log in">
        {passwordReset && !formError && (
          <p className={authBodyClassName} aria-live="polite">
            Password updated. Log in with your new password.
          </p>
        )}
        {formError && (
          <p role="alert" className={authAlertClassName} aria-live="polite">
            {formError}
          </p>
        )}
        {unverifiedEmail && (
          <div>
            {resendState === "sent" ? (
              <p className={authBodyClassName}>
                Verification email sent. Check your inbox.
              </p>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={resendState === "pending"}
                className={`${authLinkClassName} font-plain text-sm`}
              >
                {resendState === "pending"
                  ? "Sending…"
                  : "Resend verification email"}
              </button>
            )}
          </div>
        )}
      </AuthHeader>

      <div className="flex flex-col gap-6">
        <Field data-invalid={Boolean(errors.email) || undefined}>
          <FieldLabel htmlFor="email" className={authLabelClassName}>
            Email
          </FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            placeholder="rafiq@example.com"
            className={authInputClassName}
          />
          <FieldError className="font-plain">{errors.email}</FieldError>
        </Field>

        <Field data-invalid={Boolean(errors.password) || undefined}>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="password" className={authLabelClassName}>
              Password
            </FieldLabel>
            <Link
              href="/forgot-password"
              className={`${authLinkClassName} font-plain text-xs text-white/60 hover:text-white`}
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            placeholder="Your password"
            className={authInputClassName}
          />
          <FieldError className="font-plain">{errors.password}</FieldError>
        </Field>
      </div>

      <div className="flex flex-col gap-5">
        <button type="submit" disabled={isPending} className={authCtaClassName}>
          {isPending ? "Logging in…" : "Log in"}
          <CtaArrow />
        </button>

        <AuthDivider />

        <GoogleButton callbackURL={redirectTo} />
      </div>

      <AuthFooterRow>
        <span className={authMutedLabelClassName}>
          Don&apos;t have an account?
        </span>
        <Link href="/register" className={authLabelLinkClassName}>
          Create one
        </Link>
      </AuthFooterRow>
    </form>
  );
}
