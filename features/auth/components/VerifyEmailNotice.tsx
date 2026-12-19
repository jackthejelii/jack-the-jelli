"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import EmailCodeForm, {
  AccountHint,
} from "@/features/auth/components/EmailCodeForm";
import {
  AuthFooterRow,
  AuthHeader,
  CtaArrow,
  authBodyClassName,
  authCtaClassName,
  authInputClassName,
  authLabelClassName,
  authLabelLinkClassName,
  authLinkClassName,
} from "@/features/auth/components/auth-ui";
import { loginSchema } from "@/features/auth/lib/auth-schema";
import { finishSignIn } from "@/features/auth/lib/finish-sign-in";
import {
  clearPendingVerificationEmail,
  readPendingPassword,
  readPendingVerificationEmail,
  rememberPendingVerificationEmail,
} from "@/features/auth/lib/pending-verification";
import { withRedirect } from "@/features/auth/lib/redirect";
import { sendVerificationCode } from "@/features/auth/lib/send-code";

// sessionStorage never changes under us, so there is nothing to subscribe to.
// The server snapshot is null: the address only ever exists in this tab.
const subscribeNever = () => () => {};
const noStoredEmail = () => null;

interface VerifyEmailNoticeProps {
  /** The signed-in user's address, when there is an unverified session. */
  email?: string;
  verified: boolean;
  /** Arrived from a verification link sent before codes replaced them. */
  linkFailed: boolean;
  /** An order was attached to this account during sign-up. Copy only. */
  claimed?: boolean;
  /** Already narrowed by safeRedirectPath. */
  redirectTo: string;
}

export default function VerifyEmailNotice({
  email: sessionEmail,
  verified,
  linkFailed,
  claimed = false,
  redirectTo,
}: VerifyEmailNoticeProps) {
  const router = useRouter();
  // RegisterForm leaves the new address in sessionStorage rather than the URL.
  // Opened any other way (a new tab, a bookmark) there is none, and the form
  // below asks for it instead.
  const storedEmail = useSyncExternalStore(
    subscribeNever,
    readPendingVerificationEmail,
    noStoredEmail,
  );
  // undefined: use the stored address. null: ask for one.
  const [chosenEmail, setChosenEmail] = useState<string | null | undefined>(
    undefined,
  );
  const email = chosenEmail === undefined ? storedEmail : chosenEmail;

  useEffect(() => {
    if (verified) clearPendingVerificationEmail();
  }, [verified]);

  // Next keeps a page you navigated away from mounted but hidden, and runs its
  // effect cleanups. Forget the choice then, or a later sign-up in this tab
  // would be shown the earlier address.
  useEffect(() => () => setChosenEmail(undefined), []);

  if (verified) {
    const next = claimed
      ? { href: "/my-orders", label: "View My Orders" }
      : redirectTo === "/"
        ? { href: "/", label: "Continue Shopping" }
        : { href: redirectTo, label: "Continue" };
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
        <Link href={next.href} className={authCtaClassName}>
          {next.label}
          <CtaArrow />
        </Link>
      </div>
    );
  }

  function handleVerified() {
    if (!claimed && redirectTo !== "/") return finishSignIn(router, redirectTo);
    // Re-renders this page with the new session, which shows the verified
    // state above. Never settles, so the button stays busy until it does.
    router.refresh();
    return new Promise<void>(() => {});
  }

  const title = email
    ? "Check your email"
    : linkFailed
      ? "Link expired"
      : "Verify your email";

  return (
    <div className="flex w-full max-w-md flex-col gap-8">
      <AuthHeader title={title}>
        {claimed && (
          <p className={authBodyClassName}>
            Your order is already attached. It will be under My Orders as soon
            as you verify.
          </p>
        )}
      </AuthHeader>

      {email ? (
        <EmailCodeForm
          key={email}
          email={email}
          password={readPendingPassword(email)}
          onVerified={handleVerified}
          onChangeEmail={() => setChosenEmail(null)}
        >
          <AccountHint loginHref={withRedirect("/login", redirectTo)} />
        </EmailCodeForm>
      ) : (
        <AskForEmail
          defaultEmail={sessionEmail}
          linkFailed={linkFailed}
          registerHref={withRedirect("/register", redirectTo)}
          onSent={(address) => {
            rememberPendingVerificationEmail(address);
            setChosenEmail(address);
          }}
        />
      )}

      <AuthFooterRow>
        <Link
          href={withRedirect("/login", redirectTo)}
          className={authLabelLinkClassName}
        >
          Back to log in
        </Link>
      </AuthFooterRow>
    </div>
  );
}

const emailSchema = loginSchema.pick({ email: true });

interface AskForEmailProps {
  defaultEmail?: string;
  linkFailed: boolean;
  registerHref: string;
  onSent: (email: string) => void;
}

/** Which address to verify, when this tab doesn't know. */
function AskForEmail({
  defaultEmail,
  linkFailed,
  registerHref,
  onSent,
}: AskForEmailProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = emailSchema.safeParse({ email: formData.get("email") });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email");
      return;
    }

    setError(null);
    setIsPending(true);
    const sendError = await sendVerificationCode(parsed.data.email);
    setIsPending(false);
    if (sendError) setError(sendError);
    else onSent(parsed.data.email);
  }

  return (
    <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-5">
      <p className={authBodyClassName}>
        {linkFailed && "We now use a code instead of a link. "}
        Enter the email you signed up with and we&apos;ll send you a new code.
        Typed the wrong address at sign-up?{" "}
        <Link href={registerHref} className={authLinkClassName}>
          Create your account again
        </Link>
        .
      </p>
      <Field data-invalid={Boolean(error) || undefined}>
        <FieldLabel htmlFor="verify-email" className={authLabelClassName}>
          Email
        </FieldLabel>
        <Input
          id="verify-email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={defaultEmail}
          aria-invalid={Boolean(error)}
          placeholder="rafiq@example.com"
          className={authInputClassName}
        />
        <FieldError className="font-plain">{error}</FieldError>
      </Field>
      <button type="submit" disabled={isPending} className={authCtaClassName}>
        {isPending ? "Sending…" : "Send Code"}
        <CtaArrow />
      </button>
    </form>
  );
}
