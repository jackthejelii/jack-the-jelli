"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import EmailSignUpForm from "@/features/auth/components/EmailSignUpForm";
import EmailVerificationWarning from "@/features/auth/components/EmailVerificationWarning";
import GoogleButton from "@/features/auth/components/GoogleButton";
import { claimReceiptOrder } from "@/features/checkout/lib/claim-actions";
import { useIsInAppBrowser } from "@/features/auth/lib/in-app-browser";
import { rememberPendingVerificationEmail } from "@/features/auth/lib/pending-verification";
import { withRedirect } from "@/features/auth/lib/redirect";
import {
  AuthDivider,
  AuthFooterRow,
  AuthHeader,
  authBodyClassName,
  authLabelLinkClassName,
  authMutedLabelClassName,
} from "@/features/auth/components/auth-ui";

interface RegisterFormProps {
  /**
   * An order number this browser holds a receipt for, already verified by the
   * page. When present, sign-up attaches that order to the new account.
   */
  claimOrder?: string;
  /** The address given at checkout, when there was one. */
  defaultEmail?: string;
  /** Already narrowed by safeRedirectPath. */
  redirectTo: string;
  /** 0 hides the discount wording. */
  memberPercent: number;
}

export default function RegisterForm({
  claimOrder,
  defaultEmail,
  redirectTo,
  memberPercent,
}: RegisterFormProps) {
  const router = useRouter();
  const inAppBrowser = useIsInAppBrowser();

  async function handleSignedUp(email: string, password: string) {
    // Attach the order now, while the receipt cookie is still in this browser
    // and the account is seconds old — not on first sign-in, which may be
    // hours later on a different device.
    let claimed = false;
    if (claimOrder) {
      try {
        ({ claimed } = await claimReceiptOrder(claimOrder, email));
      } catch {
        // The account was created; failing to attach the order must not read
        // as a failed sign-up. /track still finds it by number and phone.
      }
    }

    // requireEmailVerification means sign-up does not create a session; the
    // emailed code does. The address rides in sessionStorage, never the URL:
    // analytics records query strings, and an email there is personal data
    // sent to Google.
    rememberPendingVerificationEmail(email, password);
    router.push(
      claimed
        ? "/verify-email?claimed=1"
        : withRedirect("/verify-email", redirectTo),
    );
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-8">
      <AuthHeader title="Create account">
        {claimOrder && (
          <p className={authBodyClassName}>
            Order{" "}
            <span className="text-foreground tracking-[0.08em]">
              {claimOrder}
            </span>{" "}
            will be moved into this account.
          </p>
        )}
      </AuthHeader>

      <EmailVerificationWarning
        memberPercent={memberPercent}
        googleOffered={!inAppBrowser}
      />

      <div className="flex flex-col gap-5">
        <EmailSignUpForm
          defaultEmail={defaultEmail}
          withPhone
          onSignedUp={handleSignedUp}
        />

        <AuthDivider />

        {/* Google returns with a session but no way to run the claim inline, so
            it lands on /claim, which does it and forwards to My Orders. */}
        <GoogleButton
          callbackURL={
            claimOrder
              ? `/claim?order=${encodeURIComponent(claimOrder)}`
              : redirectTo
          }
        />
      </div>

      <AuthFooterRow>
        <span className={authMutedLabelClassName}>
          Already have an account?
        </span>
        <Link
          href={withRedirect("/login", redirectTo)}
          className={authLabelLinkClassName}
        >
          Log in
        </Link>
      </AuthFooterRow>
    </div>
  );
}
