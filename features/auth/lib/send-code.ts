import { authClient } from "@/lib/auth-client";
import { toConnectionError } from "@/features/auth/lib/connection-error";

/**
 * Asks for a fresh verification code. Resolves to an error message, or null.
 *
 * Better Auth's own /send-verification-email, not the email-otp plugin's send
 * endpoint (which lib/auth.ts switches off): this one only ever mails an
 * address that is still unverified, and answers the same either way.
 */
export async function sendVerificationCode(
  email: string,
): Promise<string | null> {
  const { error } = await authClient
    .sendVerificationEmail({ email })
    .catch(toConnectionError);
  if (!error) return null;
  return error.status === 429
    ? "Too many requests. Wait a few minutes and try again."
    : (error.message ?? "Couldn't send a code. Try again in a moment.");
}
