"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { registerSchema } from "@/features/auth/lib/auth-schema";
import { toConnectionError } from "@/features/auth/lib/connection-error";
import { sendVerificationCode } from "@/features/auth/lib/send-code";
import {
  RESEND_COOLDOWN_SECONDS,
  VERIFICATION_CODE_ATTEMPTS,
  VERIFICATION_CODE_LENGTH,
  VERIFICATION_CODE_MINUTES,
  toCodeDigits,
} from "@/features/auth/lib/verification-code";
import {
  CtaArrow,
  authAlertClassName,
  authBodyClassName,
  authCtaClassName,
  authInputClassName,
  authLabelClassName,
  authLinkClassName,
} from "@/features/auth/components/auth-ui";

const textButtonClassName = `${authLinkClassName} font-plain min-h-11 text-left text-sm disabled:cursor-not-allowed disabled:text-white/55 disabled:no-underline`;

interface EmailCodeFormProps {
  email: string;
  /**
   * The password just typed for this address. It becomes the account's when
   * the code is right. Left out when this page doesn't know it (a reload,
   * another device), and the form then asks for one.
   */
  password?: string;
  /** Why the code this screen promises was not sent, if it wasn't. */
  initialError?: string | null;
  /** The session now exists. The button stays busy until this settles. */
  onVerified: () => void | Promise<void>;
  /** Back out of a mistyped address. */
  onChangeEmail?: () => void;
  /** Extra help under the form, usually <AccountHint />. */
  children?: React.ReactNode;
}

/**
 * Asks for the emailed code. One component for /verify-email, /login and the
 * account popup; the heading belongs to whoever renders it. Mount it just
 * after a code was requested: the resend cooldown starts from there.
 */
export default function EmailCodeForm({
  email,
  password,
  initialError = null,
  onVerified,
  onChangeEmail,
  children,
}: EmailCodeFormProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null);

  // When the newest code went out, and how many wrong tries it has had. The
  // server answers every refusal identically (see lib/auth.ts), so "expired"
  // and "too many tries" are worked out here.
  const [sentAt, setSentAt] = useState<number | null>(() =>
    initialError ? null : Date.now(),
  );
  const [wrongTries, setWrongTries] = useState(0);
  const codeSpent = wrongTries >= VERIFICATION_CODE_ATTEMPTS;

  // Measured against the clock rather than counted down: a phone pauses the
  // timer while the customer is away in their mail app.
  const [now, setNow] = useState(() => Date.now());
  const waitMs =
    sentAt === null ? 0 : sentAt + RESEND_COOLDOWN_SECONDS * 1000 - now;
  const secondsLeft = Math.max(0, Math.ceil(waitMs / 1000));
  const coolingDown = secondsLeft > 0;

  useEffect(() => {
    if (!coolingDown) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [coolingDown]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || codeSpent) return;
    setStatus("");

    if (code.length !== VERIFICATION_CODE_LENGTH) {
      setError(`Enter all ${VERIFICATION_CODE_LENGTH} digits of the code.`);
      inputRef.current?.focus();
      return;
    }

    const chosen =
      password ?? String(new FormData(event.currentTarget).get("password"));
    const passwordCheck = registerSchema.shape.password.safeParse(chosen);
    if (!passwordCheck.success) {
      setError(passwordCheck.error.issues[0]?.message ?? "Enter a password.");
      return;
    }

    setError(null);
    setBusy("verify");
    // A variable, not a literal: the plugin's types don't know `password`,
    // which lib/auth.ts requires (see beforeEmailVerification there).
    const body = { email, otp: code, password: chosen };
    const { error: verifyError } = await authClient.emailOtp
      .verifyEmail(body)
      .catch(toConnectionError);

    if (!verifyError) {
      await onVerified();
      setBusy(null);
      return;
    }

    setBusy(null);
    if (verifyError.status === 429) {
      setError("Too many attempts. Wait a minute and try again.");
    } else if (verifyError.code !== "INVALID_OTP") {
      setError(verifyError.message ?? "Couldn't check the code. Try again.");
    } else {
      const tries = wrongTries + 1;
      setWrongTries(tries);
      const expired =
        sentAt !== null &&
        Date.now() - sentAt > VERIFICATION_CODE_MINUTES * 60 * 1000;
      if (expired) {
        setError("That code has expired. Send a new one below.");
      } else if (tries >= VERIFICATION_CODE_ATTEMPTS) {
        setError(
          "Too many wrong tries, so that code no longer works. Send a new one below.",
        );
      } else {
        setError(
          "That code isn't right, or it has expired. Check the newest email from us.",
        );
      }
    }
    inputRef.current?.select();
  }

  async function handleResend() {
    if (busy || coolingDown) return;
    setError(null);
    setStatus("");
    setBusy("resend");
    const sendError = await sendVerificationCode(email);
    setBusy(null);
    if (sendError) {
      setError(sendError);
      return;
    }
    const sent = Date.now();
    setSentAt(sent);
    setNow(sent);
    setWrongTries(0);
    setCode("");
    setStatus("New code sent. Older codes no longer work.");
    // The button is about to be disabled, which would drop keyboard focus.
    inputRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-6">
      <p className={`${authBodyClassName} [overflow-wrap:anywhere]`}>
        Enter the {VERIFICATION_CODE_LENGTH}-digit code we emailed to{" "}
        <span className="text-foreground">{email}</span>. It works for{" "}
        {VERIFICATION_CODE_MINUTES} minutes. If nothing arrives within a minute,
        check your spam folder, then send a new code.
      </p>

      <form
        method="post"
        onSubmit={handleSubmit}
        className="flex flex-col gap-5"
      >
        <Field data-invalid={Boolean(error) || undefined}>
          <FieldLabel htmlFor={id} className={authLabelClassName}>
            Verification code
          </FieldLabel>
          {/* No maxLength: it would cut a pasted "123 456" before the space
              is removed. */}
          <Input
            ref={inputRef}
            id={id}
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            enterKeyHint="done"
            value={code}
            onChange={(event) => setCode(toCodeDigits(event.target.value))}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            placeholder="000000"
            className={`${authInputClassName} h-16 text-center text-[28px] tracking-[0.3em] tabular-nums md:text-[28px]`}
          />
        </Field>

        {password === undefined && (
          <Field>
            <FieldLabel
              htmlFor={`${id}-password`}
              className={authLabelClassName}
            >
              Password
            </FieldLabel>
            <Input
              id={`${id}-password`}
              name="password"
              type="password"
              autoComplete="new-password"
              aria-describedby={`${id}-password-help`}
              placeholder="At least 8 characters"
              className={authInputClassName}
            />
            <p id={`${id}-password-help`} className={authBodyClassName}>
              This will be the password for your account.
            </p>
          </Field>
        )}

        {error && (
          <p id={`${id}-error`} role="alert" className={authAlertClassName}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy !== null || codeSpent}
          className={authCtaClassName}
        >
          {busy === "verify" ? "Verifying…" : "Verify Email"}
          <CtaArrow />
        </button>
      </form>

      <div>
        <p role="status" className={authBodyClassName}>
          {status}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-x-6">
          <button
            type="button"
            onClick={handleResend}
            disabled={busy !== null || coolingDown}
            className={textButtonClassName}
          >
            {busy === "resend"
              ? "Sending…"
              : coolingDown
                ? `Send a new code in ${secondsLeft}s`
                : "Send a new code"}
          </button>
          {onChangeEmail && (
            <button
              type="button"
              onClick={onChangeEmail}
              className={textButtonClassName}
            >
              Use a different email
            </button>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}

interface AccountHintProps {
  /** In the popup: switch to login in place instead of leaving the page. */
  onLogin?: () => void;
  loginHref?: string;
}

/**
 * Registering with an address that already has an account returns a success
 * response and sends nothing — Better Auth does that on purpose so sign-up
 * can't be used to probe which emails are registered. That leaves the code
 * step as the dead end unless it says so.
 */
export function AccountHint({
  onLogin,
  loginHref = "/login",
}: AccountHintProps) {
  return (
    <p className={authBodyClassName}>
      Still nothing? This address may already have an account:{" "}
      {onLogin ? (
        <button
          type="button"
          onClick={onLogin}
          className={`${authLinkClassName} font-plain`}
        >
          log in
        </button>
      ) : (
        <Link href={loginHref} className={authLinkClassName}>
          log in
        </Link>
      )}{" "}
      or{" "}
      <Link
        href="/forgot-password"
        target={onLogin ? "_blank" : undefined}
        className={authLinkClassName}
      >
        reset your password
        {onLogin && <span className="sr-only"> (opens in a new tab)</span>}
      </Link>
      .
    </p>
  );
}
