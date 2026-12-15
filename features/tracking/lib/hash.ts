// Normalising and hashing for the Meta Conversions API (tracking-plan.md §5).
//
// Meta only accepts customer details as SHA-256 hex of a normalised value, so
// this is the one place a phone number or email is turned into what leaves
// the server. Web Crypto only (`crypto.subtle`), which exists both in Node and
// on Cloudflare Workers — no `node:crypto`.

/** Lowercase hex SHA-256 of a UTF-8 string. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * Meta's phone format: digits only, country code first, no `+` and no leading
 * zero. `phoneKey` is the canonical `01XXXXXXXXX` from normalizeBdPhone, so
 * swapping its trunk `0` for `880` gives `8801XXXXXXXXX`.
 */
export function normalizePhoneBD(phoneKey: string): string {
  return `880${phoneKey.slice(1)}`;
}

/** Meta's email format: surrounding whitespace removed, all lowercase. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
