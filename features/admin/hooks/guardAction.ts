import { toast } from "sonner";

import type { AdminFormState } from "@/features/admin/lib/form-state";

/** Shown when a Server Action throws instead of returning a state. */
export const ACTION_FAILED_MESSAGE =
  "That didn't save. Check your connection and try again.";

/** Stays until dismissed: it asks the operator to come back later. */
export function showWarning(warning: string | undefined) {
  if (warning) {
    toast.warning(warning, { duration: Infinity, closeButton: true });
  }
}

/**
 * A Server Action can die under the host's CPU limit, or lose the network,
 * mid-request. React then rethrows from the form action into the nearest error
 * boundary, so the operator sees a broken page or nothing at all while the
 * change never applied. This turns that throw into the same `{ ok: false,
 * message }` an ordinary refusal returns, so every call site's existing toast
 * and inline error cover it with nothing optimistic left on screen.
 *
 * What was typed is echoed back in `values`, because React resets an
 * uncontrolled form once its action settles and the retry would otherwise start
 * from a blank form.
 *
 * Redirects and not-found are the framework's own signals, not failures, so
 * they pass through untouched.
 */
export function guardAction<S extends AdminFormState>(
  action: (state: S, formData: FormData) => Promise<S>,
): (state: S, formData: FormData) => Promise<S> {
  return async (state, formData) => {
    try {
      const result = await action(state, formData);
      // A redirect can resolve with nothing.
      showWarning(result?.warning);
      return result;
    } catch (error) {
      const digest = (error as { digest?: unknown } | null)?.digest;
      if (typeof digest === "string" && digest.startsWith("NEXT_")) throw error;

      const values: Record<string, string> = {};
      for (const [key, value] of formData.entries()) {
        if (typeof value === "string") values[key] = value;
      }
      return { ok: false, values, message: ACTION_FAILED_MESSAGE } as S;
    }
  };
}
