"use client";

import { useId, useState } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { toConnectionError } from "@/features/auth/lib/connection-error";
import { registerSchema } from "@/features/auth/lib/auth-schema";
import {
  CtaArrow,
  authAlertClassName,
  authCtaClassName,
  authInputClassName,
  authLabelClassName,
} from "@/features/auth/components/auth-ui";

type FieldErrors = Partial<
  Record<"name" | "email" | "password" | "phone", string>
>;

// Better Auth's own strings for these read as internal status ("Password too
// short") rather than as something to do about it.
const REGISTER_ERROR_MESSAGES: Record<string, string> = {
  PASSWORD_TOO_SHORT: "Password must be at least 8 characters.",
  PASSWORD_TOO_LONG: "That password is too long.",
  INVALID_EMAIL: "Enter a valid email address.",
  FAILED_TO_CREATE_USER:
    "We couldn't create your account. Try again in a moment.",
};

interface EmailSignUpFormProps {
  defaultName?: string;
  defaultEmail?: string;
  /** The optional phone field. Checkout already has its own. */
  withPhone?: boolean;
  /**
   * The sign-up was accepted and a code is on its way. There is no session
   * yet: that comes with the code, which must be sent along with this same
   * password. The button stays busy until this settles.
   */
  onSignedUp: (email: string, password: string) => void | Promise<void>;
}

/** Email sign-up, shared by /register and the account popup. */
export default function EmailSignUpForm({
  defaultName,
  defaultEmail,
  withPhone = false,
  onSignedUp,
}: EmailSignUpFormProps) {
  // Prefixed ids: the popup opens over checkout, which has its own #email.
  const id = useId();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const formData = new FormData(event.currentTarget);
    const parsed = registerSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
      phone: formData.get("phone") ?? undefined,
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

    const { error } = await authClient.signUp
      .email(parsed.data)
      .catch(toConnectionError);

    if (error) {
      setIsPending(false);
      // Note there is no "email already registered" branch to write: with
      // requireEmailVerification on, Better Auth answers a duplicate sign-up
      // with a normal success response and sends nothing, so sign-up can't be
      // used to probe which addresses exist. AccountHint carries the recovery
      // hint for that case on the code step instead.
      setFormError(
        error.status === 429
          ? "Too many attempts. Wait a few minutes and try again."
          : (REGISTER_ERROR_MESSAGES[error.code ?? ""] ??
              error.message ??
              "Registration failed. Please try again."),
      );
      return;
    }

    await onSignedUp(parsed.data.email, parsed.data.password);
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
      <Field data-invalid={Boolean(errors.name) || undefined}>
        <FieldLabel htmlFor={`${id}-name`} className={authLabelClassName}>
          Full Name
        </FieldLabel>
        <Input
          id={`${id}-name`}
          name="name"
          autoComplete="name"
          defaultValue={defaultName}
          aria-invalid={Boolean(errors.name)}
          placeholder="Rafiq Ahmed"
          className={authInputClassName}
        />
        <FieldError className="font-plain">{errors.name}</FieldError>
      </Field>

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
        <FieldLabel htmlFor={`${id}-password`} className={authLabelClassName}>
          Password
        </FieldLabel>
        <Input
          id={`${id}-password`}
          name="password"
          type="password"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.password)}
          placeholder="At least 8 characters"
          className={authInputClassName}
        />
        <FieldError className="font-plain">{errors.password}</FieldError>
      </Field>

      {withPhone && (
        <Field data-invalid={Boolean(errors.phone) || undefined}>
          <FieldLabel htmlFor={`${id}-phone`} className={authLabelClassName}>
            Phone <span className="text-white/45">(optional)</span>
          </FieldLabel>
          <Input
            id={`${id}-phone`}
            name="phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            placeholder="01XXXXXXXXX"
            className={authInputClassName}
          />
          <FieldError className="font-plain">{errors.phone}</FieldError>
        </Field>
      )}

      {formError && (
        <p role="alert" className={authAlertClassName}>
          {formError}
        </p>
      )}

      <button type="submit" disabled={isPending} className={authCtaClassName}>
        {isPending ? "Creating Account…" : "Create Account"}
        <CtaArrow />
      </button>
    </form>
  );
}
