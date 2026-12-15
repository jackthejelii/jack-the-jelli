"use client";

import Link from "next/link";
import { useState } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { toConnectionError } from "@/features/auth/lib/connection-error";
import { loginSchema } from "@/features/auth/lib/auth-schema";
import {
  AuthFooterRow,
  AuthHeader,
  CtaArrow,
  authBodyClassName,
  authCtaClassName,
  authInputClassName,
  authLabelClassName,
  authLabelLinkClassName,
} from "@/features/auth/components/auth-ui";

const emailSchema = loginSchema.pick({ email: true });

export default function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    const parsed = emailSchema.safeParse({ email: formData.get("email") });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email");
      return;
    }

    setIsPending(true);
    // The server answers 200 whether or not the address is registered, so an
    // error here is never about account existence — it's a transport failure,
    // a 429, or a misconfigured server. Reporting "check your email" for those
    // strands the user waiting on a message that was never sent.
    const { error: requestError } = await authClient
      .requestPasswordReset({
        email: parsed.data.email,
        redirectTo: "/reset-password",
      })
      .catch(toConnectionError);
    setIsPending(false);

    if (requestError) {
      setError(
        requestError.status === 429
          ? "Too many requests. Wait a moment and try again."
          : "We couldn't send the reset link. Check your connection and try again.",
      );
      return;
    }

    setSent(true);
  }

  if (sent) {
    return (
      <div className="flex w-full max-w-md flex-col gap-10">
        <AuthHeader title="Check your email">
          <p className={authBodyClassName} aria-live="polite">
            If an account exists for that address, we&apos;ve sent a link to
            reset your password.
          </p>
        </AuthHeader>
        <AuthFooterRow>
          <Link href="/login" className={authLabelLinkClassName}>
            Back to log in
          </Link>
        </AuthFooterRow>
      </div>
    );
  }

  return (
    <form
      // Before hydration a click submits natively, and the default GET would
      // put every field, passwords included, into the URL (and analytics).
      method="post"
      onSubmit={handleSubmit}
      className="flex w-full max-w-md flex-col gap-10"
    >
      <AuthHeader title="Forgot password">
        <p className={authBodyClassName}>
          Enter your email and we&apos;ll send you a link to reset your
          password.
        </p>
      </AuthHeader>

      <Field data-invalid={Boolean(error) || undefined}>
        <FieldLabel htmlFor="email" className={authLabelClassName}>
          Email
        </FieldLabel>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(error)}
          placeholder="rafiq@example.com"
          className={authInputClassName}
        />
        <FieldError className="font-plain">{error}</FieldError>
      </Field>

      <button type="submit" disabled={isPending} className={authCtaClassName}>
        {isPending ? "Sending…" : "Send Reset Link"}
        <CtaArrow />
      </button>

      <AuthFooterRow>
        <Link href="/login" className={authLabelLinkClassName}>
          Back to log in
        </Link>
      </AuthFooterRow>
    </form>
  );
}
