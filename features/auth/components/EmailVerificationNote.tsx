import { MailCheck } from "lucide-react";
import { VERIFICATION_CODE_LENGTH } from "@/features/auth/lib/verification-code";

/**
 * Said before the form, not after it, so an email sign-up isn't surprised by
 * the code step. A plain note in the panel's own colours, not an alert: it
 * explains the next step and shouldn't read as a reason not to sign up.
 */
export default function EmailVerificationNote({
  memberPercent,
}: {
  /** 0 leaves the discount out of the wording. */
  memberPercent: number;
}) {
  return (
    <p className="chrome-panel font-plain text-on-surface-variant flex gap-3 px-4 py-3 text-[13px] leading-relaxed">
      <MailCheck
        aria-hidden
        className="text-foreground mt-0.5 size-4 shrink-0"
      />
      <span>
        We&apos;ll email you a {VERIFICATION_CODE_LENGTH}-digit code to confirm
        your address
        {memberPercent > 0 &&
          `. Your ${memberPercent}% member discount starts once it's confirmed`}
        .
      </span>
    </p>
  );
}
