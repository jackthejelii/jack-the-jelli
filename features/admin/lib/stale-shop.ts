import { wasInvalidationRefused } from "@/lib/cache-refusals";
import {
  STALE_SHOP_WARNING,
  type AdminFormState,
} from "@/features/admin/lib/form-state";

/** Adds the warning to a successful result when the shop's cache wasn't expired. */
export async function withStaleShopWarning<S extends AdminFormState>(
  state: S,
): Promise<S> {
  return (await wasInvalidationRefused())
    ? { ...state, warning: STALE_SHOP_WARNING }
    : state;
}
