// What the customer has typed at checkout, saved as they type so a reload, the
// trip to Google or a visit to their inbox for a sign-up code doesn't lose it.
// It holds an address and a phone number, so: sessionStorage only (this tab,
// gone when it closes), an expiry that slides with every save, and never in a
// URL. The applied code is kept as text only; it is checked again on restore.

const DRAFT_KEY = "jtj-checkout-draft";
const TTL_MS = 30 * 60 * 1000;

/** The fields typed into plain inputs, by form field name. */
export const TYPED_FIELDS = [
  "fullName",
  "phone",
  "email",
  "street",
  "thana",
  "notes",
] as const;

const DRAFT_FIELDS = [...TYPED_FIELDS, "district", "couponCode"] as const;

export type CheckoutDraft = Partial<
  Record<(typeof DRAFT_FIELDS)[number], string>
>;

/** The customer's own values out of the form, ready to echo back or save. */
export function readTypedValues(formData: FormData): CheckoutDraft {
  const values: CheckoutDraft = {};
  for (const field of DRAFT_FIELDS) {
    const value = formData.get(field);
    if (typeof value === "string") values[field] = value;
  }
  return values;
}

export function saveCheckoutDraft(draft: CheckoutDraft): void {
  // Nothing typed is nothing worth keeping, and must not wipe a real draft
  // before it has been put back.
  if (!DRAFT_FIELDS.some((field) => draft[field])) return;
  try {
    window.sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ values: draft, expiresAt: Date.now() + TTL_MS }),
    );
  } catch {
    // Storage refused or full: the customer retypes, nothing breaks.
  }
}

export function clearCheckoutDraft(): void {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing was stored if storage is unavailable.
  }
}

/** The saved draft, or null if there is none or it expired. */
export function readCheckoutDraft(): CheckoutDraft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;

    const stored = JSON.parse(raw) as {
      values?: Record<string, unknown>;
      expiresAt?: unknown;
    } | null;
    if (
      !stored?.values ||
      typeof stored.expiresAt !== "number" ||
      stored.expiresAt < Date.now()
    ) {
      clearCheckoutDraft();
      return null;
    }

    const draft: CheckoutDraft = {};
    for (const field of DRAFT_FIELDS) {
      const value = stored.values[field];
      if (typeof value === "string" && value) draft[field] = value;
    }
    return draft;
  } catch {
    return null;
  }
}
