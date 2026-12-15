"use client";

import { useState } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { accountSchema } from "@/features/account/lib/account-schema";
import {
  boxedInputClassName,
  fieldLabelClassName,
} from "@/features/account/lib/account-form";

/** The lib's boxed input, tuned for black: brighter hairline on hover/focus. */
const inputClassName = `${boxedInputClassName} border-white/20 bg-white/[0.03] hover:border-white/35 focus-visible:bg-white/[0.05] focus-visible:ring-0 placeholder:text-white/35 md:text-[15px]`;

/** Square status chip beside the email. */
const chipClassName =
  "inline-flex h-6 items-center border px-2 text-[10px] font-semibold tracking-[0.08em] uppercase";

type FieldErrors = Partial<Record<"name" | "phone", string>>;

interface AccountFormProps {
  email: string;
  emailVerified: boolean;
  name: string;
  phone?: string;
}

export default function AccountForm({
  email,
  emailVerified,
  name: initialName,
  phone: initialPhone,
}: AccountFormProps) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "pending" | "sent">(
    "idle",
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const formData = new FormData(event.currentTarget);
    const parsed = accountSchema.safeParse({
      name: formData.get("name"),
      phone: formData.get("phone"),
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

    try {
      // phone has additionalFields input: true, so it's updatable here — role
      // (input: false) is never accepted by this endpoint, by construction.
      const { error } = await authClient.updateUser({
        name: parsed.data.name,
        phone: parsed.data.phone ?? "",
      });

      if (error) {
        setFormError(error.message ?? "Couldn't save your changes. Try again.");
        return;
      }

      setSuccessMessage("Changes saved.");
    } catch {
      // A fulfilled request reports failure through `error`; only a request
      // that never completed (offline, aborted) rejects, and without this the
      // button would stay stuck on "Saving…".
      setFormError("Couldn't reach the server. Check your connection.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleResendVerification() {
    // Both flows share formError, so a stale message from a failed save would
    // otherwise sit above a resend that succeeded.
    setFormError(null);
    setResendState("pending");
    try {
      const { error } = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/verify-email",
      });
      if (error) {
        setResendState("idle");
        setFormError(error.message ?? "Couldn't resend the email. Try again.");
        return;
      }
      setResendState("sent");
    } catch {
      setResendState("idle");
      setFormError("Couldn't reach the server. Check your connection.");
    }
  }

  return (
    <form
      // Before hydration a click submits natively, and the default GET would
      // put every field, passwords included, into the URL (and analytics).
      method="post"
      onSubmit={handleSubmit}
      className="mx-auto grid w-full max-w-5xl gap-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-16"
    >
      <header>
        <h1 className="chrome-display text-[clamp(3rem,9vw,7rem)]">Account</h1>
        <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-white/65">
          The name, email and phone number on file with us.
        </p>
      </header>

      <div className="chrome-panel flex flex-col gap-7 p-6 md:p-8">
        <Field>
          <FieldLabel htmlFor="email" className={fieldLabelClassName}>
            Email
          </FieldLabel>
          <Input id="email" value={email} disabled className={inputClassName} />
          <div className="mt-1 flex flex-wrap items-center gap-3">
            {emailVerified ? (
              <span
                className={`${chipClassName} border-white/30 text-white/80`}
              >
                Verified
              </span>
            ) : (
              <>
                <span
                  className={`${chipClassName} border-destructive/60 text-destructive`}
                >
                  Not verified
                </span>
                {resendState === "sent" ? (
                  <span className="text-[13px] text-white/65">
                    Verification email sent. Check your inbox.
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendState === "pending"}
                    className="text-foreground text-[13px] underline underline-offset-4 disabled:opacity-50"
                  >
                    {resendState === "pending"
                      ? "Sending…"
                      : "Resend verification email"}
                  </button>
                )}
              </>
            )}
          </div>
        </Field>

        <Field data-invalid={Boolean(errors.name) || undefined}>
          <FieldLabel htmlFor="name" className={fieldLabelClassName}>
            Full Name
          </FieldLabel>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            defaultValue={initialName}
            aria-invalid={Boolean(errors.name)}
            className={inputClassName}
          />
          <FieldError>{errors.name}</FieldError>
        </Field>

        <Field data-invalid={Boolean(errors.phone) || undefined}>
          <FieldLabel htmlFor="phone" className={fieldLabelClassName}>
            Phone <span className="normal-case">(optional)</span>
          </FieldLabel>
          <Input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            defaultValue={initialPhone}
            aria-invalid={Boolean(errors.phone)}
            placeholder="01XXXXXXXXX"
            className={inputClassName}
          />
          <FieldError>{errors.phone}</FieldError>
        </Field>

        {formError && (
          <p
            role="alert"
            className="text-destructive text-[14px]"
            aria-live="polite"
          >
            {formError}
          </p>
        )}
        {successMessage && (
          <p className="text-[14px] text-white/80" aria-live="polite">
            {successMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="chrome-cta focus-visible:outline-ring mt-1 h-14 w-full text-[11px] font-semibold tracking-[0.08em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {isPending && (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          )}
          {isPending ? "Saving…" : "Save changes"}
          <ArrowUpRight
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
            strokeWidth={2}
          />
        </button>
      </div>
    </form>
  );
}
