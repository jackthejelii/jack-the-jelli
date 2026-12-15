import type { Metadata } from "next";
import ResetPasswordForm from "@/features/auth/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password",
  // The URL can carry a one-time token (or did, before Better Auth's
  // redirect), so the next page's document.referrer must not — GA4 and the
  // Meta Pixel both read it. "strict-origin", not "no-referrer": the latter
  // also blanks the Origin header on same-origin POSTs, which the Server
  // Action and Better Auth origin checks rely on.
  referrer: "strict-origin",
};

interface ResetPasswordPageProps {
  // Better Auth's /reset-password/:token callback redirects here with either
  // ?token=… on success or ?error=INVALID_TOKEN when the token is expired,
  // already consumed, or unknown — the two cases need different copy.
  searchParams: Promise<{ token?: string; error?: string }>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const { token, error } = await searchParams;
  return <ResetPasswordForm token={token} linkError={error} />;
}
