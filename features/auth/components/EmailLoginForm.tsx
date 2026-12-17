"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { toConnectionError } from "@/features/auth/lib/connection-error";
import { loginSchema } from "@/features/auth/lib/auth-schema";
import { sendVerificationCode } from "@/features/auth/lib/send-code";
import {
  CtaArrow,
  authAlertClassName,
  authCtaClassName,
  authInputClassName,
  authLabelClassName,
  authLinkClassName,
} from "@/features/auth/components/auth-ui";

type FieldErrors = Partial<Record<"email" | "password", string>>;

interface EmailLoginFormProps {
  defaultEmail?: string;
  /** Shown until the next attempt, e.g. a failed Google redirect. */
  initialError?: string | null;
  /** Keeps the page underneath (a half-filled checkout) from being replaced. */
  forgotPasswordInNewTab?: boolean;
  /** A session now exists. The button stays busy until this settles. */
  onLoggedIn: () => void | Promise<void>;
  /**
   * Right password, but the address was never verified. A new code has
   * already been requested; `sendError` is set when that failed.
   */
  onUnverified: (
    email: string,
    password: string,
    sendError: string | null,
  ) => void;
}

/** Email and password login, shared by /login and the account popup. */
export default function EmailLoginForm({
  defaultEmail,
  initialError = null,
  forgotPasswordInNewTab = false,
  onLoggedIn,
  onUnverified,
}: EmailLoginFormProps) {
  // Prefixed ids: the popup opens over checkout, which has its own #email.
  const id = useId();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(initialError);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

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
      .email(parsed.data)
      .catch(toConnectionError);

    if (error) {
      if (error.code === "EMAIL_NOT_VERIFIED") {
        const sendError = await sendVerificationCode(parsed.data.email);
        setIsPending(false);
        onUnverified(parsed.data.email, parsed.data.password, sendError);
        return;
      }
      setIsPending(false);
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

    await onLoggedIn();
    setIsPending(false);
  }

  return (
    <form
      // Before hydration a click submits natively, and the default GET would
      // put every field, passwords included, into the URL (and analytics).
      method="post"
      onSubmit={handleSubmit}
      className="flex flex-col gap-6"
    >
      <Field data-invalid={Boolean(errors.email) || undefined}>
        <FieldLabel htmlFor={`${id}-email`} className={authLabelClassName}>
          Email
        </FieldLabel>
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={defaultEmail}
          aria-invalid={Boolean(errors.email)}
          placeholder="rafiq@example.com"
          className={authInputClassName}
        />
        <FieldError className="font-plain">{errors.email}</FieldError>
      </Field>

      <Field data-invalid={Boolean(errors.password) || undefined}>
        <div className="flex items-center justify-between">
          <FieldLabel htmlFor={`${id}-password`} className={authLabelClassName}>
            Password
          </FieldLabel>
          <Link
            href="/forgot-password"
            target={forgotPasswordInNewTab ? "_blank" : undefined}
            className={`${authLinkClassName} font-plain text-xs text-white/60 hover:text-white`}
          >
            Forgot password?
            {forgotPasswordInNewTab && (
              <span className="sr-only"> (opens in a new tab)</span>
            )}
          </Link>
        </div>
        <Input
          id={`${id}-password`}
          name="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.password)}
          placeholder="Your password"
          className={authInputClassName}
        />
        <FieldError className="font-plain">{errors.password}</FieldError>
      </Field>

      {formError && (
        <p role="alert" className={authAlertClassName}>
          {formError}
        </p>
      )}

      <button type="submit" disabled={isPending} className={authCtaClassName}>
        {isPending ? "Logging in…" : "Log in"}
        <CtaArrow />
      </button>
    </form>
  );
}
