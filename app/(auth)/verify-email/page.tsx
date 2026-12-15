import type { Metadata } from "next";
import { getSession } from "@/lib/auth-guard";
import VerifyEmailNotice from "@/features/auth/components/VerifyEmailNotice";

export const metadata: Metadata = {
  title: "Verify Email",
  // The URL can carry a one-time token (or did, before Better Auth's
  // redirect), so the next page's document.referrer must not — GA4 and the
  // Meta Pixel both read it. "strict-origin", not "no-referrer": the latter
  // also blanks the Origin header on same-origin POSTs, which the Server
  // Action and Better Auth origin checks rely on.
  referrer: "strict-origin",
};

interface VerifyEmailPageProps {
  searchParams: Promise<{ error?: string; claimed?: string }>;
}

export default async function VerifyEmailPage({
  searchParams,
}: VerifyEmailPageProps) {
  // No `email` param: an address in the URL would reach analytics. The notice
  // reads the just-registered address from sessionStorage instead.
  const { error, claimed } = await searchParams;
  // Resolved here rather than from authClient.useSession() in the client
  // component: Better Auth's verify-email endpoint redirects here with the
  // session cookie already set, so the very first render can show the verified
  // state. Waiting on a client-side session fetch flashed "Check Your Email"
  // at someone who had just clicked the link and verified successfully.
  const session = await getSession();

  return (
    <VerifyEmailNotice
      email={session?.user.email}
      error={error}
      verified={session?.user.emailVerified === true}
      // Purely presentational — the order was already attached at sign-up, so
      // a hand-edited flag changes nothing but the copy.
      claimed={claimed === "1"}
    />
  );
}
