import { TriangleAlert } from "lucide-react";
import { VERIFICATION_CODE_LENGTH } from "@/features/auth/lib/verification-code";

interface EmailVerificationWarningProps {
  /** 0 leaves the discount out of the wording. */
  memberPercent: number;
  /** Whether a Google button is on screen to point at. */
  googleOffered: boolean;
}

/**
 * Said before the form, not after it: an email sign-up that stops at "check
 * your inbox" gives the customer neither an account nor the discount. The
 * ground is solid so the red stays readable over the chrome backdrop, and the
 * icon and heading carry the meaning without the colour.
 */
export default function EmailVerificationWarning({
  memberPercent,
  googleOffered,
}: EmailVerificationWarningProps) {
  const starts =
    memberPercent > 0
      ? `Your account and ${memberPercent}% discount start only after you enter it.`
      : "Your account starts only after you enter it.";

  return (
    <div className="border-destructive font-plain flex gap-3 border border-l-4 bg-[#1d0a0e] px-4 py-3.5 text-sm leading-relaxed">
      <TriangleAlert
        aria-hidden
        className="text-destructive mt-0.5 size-5 shrink-0"
      />
      <div className="min-w-0">
        <p className="text-destructive font-semibold">
          Signing up with email? You&apos;ll need to verify it.
        </p>
        <p className="text-foreground mt-1">
          We&apos;ll send a {VERIFICATION_CODE_LENGTH}-digit code to your inbox.{" "}
          {starts}
          {googleOffered && " Want to skip this? Continue with Google."}
        </p>
      </div>
    </div>
  );
}
