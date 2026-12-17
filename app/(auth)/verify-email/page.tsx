import type { Metadata } from "next";
import { getSession } from "@/lib/auth-guard";
import VerifyEmailNotice from "@/features/auth/components/VerifyEmailNotice";
import { safeRedirectPath } from "@/features/auth/lib/redirect";

export const metadata: Metadata = {
  title: "Verify Email",
  // Links sent before codes replaced them arrive here through a URL with a
  // one-time token, so the next page's document.referrer must not carry it —
  // GA4 and the Meta Pixel both read it. "strict-origin", not "no-referrer": the latter
  // also blanks the Origin header on same-origin POSTs, which the Server
  // Action and Better Auth origin checks rely on.
  referrer: "strict-origin",
};

interface VerifyEmailPageProps {
  searchParams: Promise<{
    error?: string;
    claimed?: string;
    redirect?: string | string[];
  }>;
}

export default async function VerifyEmailPage({
  searchParams,
}: VerifyEmailPageProps) {
  // No `email` param: an address in the URL would reach analytics. The notice
  // reads the just-registered address from sessionStorage instead.
  const { error, claimed, redirect } = await searchParams;
  // Entering the code sets the session cookie and refreshes this page, so the
  // verified state is simply "there is a session for a verified address".
  const session = await getSession();

  return (
    <VerifyEmailNotice
      email={session?.user.email}
      verified={session?.user.emailVerified === true}
      linkFailed={Boolean(error)}
      // Purely presentational — the order was already attached at sign-up, so
      // a hand-edited flag changes nothing but the copy.
      claimed={claimed === "1"}
      redirectTo={safeRedirectPath(redirect)}
    />
  );
}
