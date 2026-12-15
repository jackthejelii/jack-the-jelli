"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { toConnectionError } from "@/features/auth/lib/connection-error";
import {
  AuthHeader,
  CtaArrow,
  authAlertClassName,
  authBodyClassName,
  authCtaClassName,
  authInputClassName,
  authLabelClassName,
} from "@/features/auth/components/auth-ui";

interface ResetPasswordFormProps {
  token?: string;
  linkError?: string;
}

export default function ResetPasswordForm({
  token,
  linkError,
}: ResetPasswordFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  if (!token) {
    // INVALID_TOKEN is the only code this callback emits, and it covers
    // expired and already-used alike — "malformed" is only right when the
    // callback never ran and the URL simply carries no token at all.
    const expired = linkError === "INVALID_TOKEN";
    return (
      <div className="flex w-full max-w-md flex-col gap-10">
        <AuthHeader title={expired ? "Link Expired" : "Invalid Reset Link"}>
          <p className={authBodyClassName}>
            {expired
              ? "Reset links are valid for one hour and can only be used once. Request a new one to continue."
              : "This password reset link is missing or malformed. Request a new one."}
          </p>
        </AuthHeader>
        <Link href="/forgot-password" className={authCtaClassName}>
          Request New Link
          <CtaArrow />
        </Link>
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    const newPassword = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsPending(true);
    const { error: resetError } = await authClient
      .resetPassword({
        newPassword,
        token,
      })
      .catch(toConnectionError);
    setIsPending(false);

    if (resetError) {
      // Better Auth consumes the token on the first successful reset, so a
      // second submit comes back as INVALID_TOKEN — "invalid token" on its own
      // reads like a bug rather than something the user can act on.
      setError(
        resetError.code === "INVALID_TOKEN"
          ? "This link has expired or has already been used. Request a new one."
          : (resetError.message ??
              "Couldn't reset your password. Please try again."),
      );
      return;
    }

    // Reset does not sign the user in — send them to the form they now have a
    // working password for, with an explicit confirmation rather than a bare
    // login screen that looks like the reset silently failed.
    router.push("/login?reset=1");
  }

  return (
    <form
      // Before hydration a click submits natively, and the default GET would
      // put every field, passwords included, into the URL (and analytics).
      method="post"
      onSubmit={handleSubmit}
      className="flex w-full max-w-md flex-col gap-10"
    >
      <AuthHeader title="Reset password">
        {error && (
          <p role="alert" className={authAlertClassName} aria-live="polite">
            {error}
          </p>
        )}
      </AuthHeader>

      <div className="flex flex-col gap-6">
        <Field>
          <FieldLabel htmlFor="password" className={authLabelClassName}>
            New Password
          </FieldLabel>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            className={authInputClassName}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="confirmPassword" className={authLabelClassName}>
            Confirm Password
          </FieldLabel>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            className={authInputClassName}
          />
        </Field>
      </div>

      <button type="submit" disabled={isPending} className={authCtaClassName}>
        {isPending ? "Resetting…" : "Reset Password"}
        <CtaArrow />
      </button>
    </form>
  );
}
