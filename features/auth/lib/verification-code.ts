/**
 * The numbers behind the emailed sign-up code. Shared by the server config
 * (lib/auth.ts), the email (lib/email.ts) and the form that asks for the code,
 * so what the customer is told always matches what the server enforces.
 */
export const VERIFICATION_CODE_LENGTH = 6;
export const VERIFICATION_CODE_MINUTES = 10;
/** Wrong tries allowed per code. After that only a new code works. */
export const VERIFICATION_CODE_ATTEMPTS = 3;
export const RESEND_COOLDOWN_SECONDS = 60;

/**
 * What was typed or pasted, reduced to the code itself: spaces and dashes
 * dropped, and Bangla digits (a numeric keypad in a Bangla keyboard types
 * them) read as the ordinary ones.
 */
export function toCodeDigits(value: string): string {
  return value
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
    .replace(/\D/g, "")
    .slice(0, VERIFICATION_CODE_LENGTH);
}
