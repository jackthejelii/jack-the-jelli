"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ACTION_FAILED_MESSAGE,
  showWarning,
} from "@/features/admin/hooks/guardAction";
import { setProductsFeatured } from "@/features/admin/lib/product-actions";

/**
 * Staged Featured changes for the inventory table.
 *
 * A star click only records the state the admin wants, here in the browser;
 * nothing reaches the server until Apply sends the whole set as one request.
 * Curating the homepage strip is a run of clicks, and one request per click —
 * each a write plus a full re-render of this page — was enough to trip the
 * Worker's CPU limit and take the site down for a few minutes. See
 * setProductsFeatured.
 *
 * Only real differences are kept: clicking a star back to where the server has
 * it drops the entry, so the count on the bar is the number of products that
 * will actually change. Entries are keyed by product id, so they survive moving
 * between pages of the table and are all applied together.
 */
interface FeaturedChangesValue {
  /** The state the star should show: staged if there is one, else the server's. */
  shown: (id: string, featured: boolean) => boolean;
  toggle: (id: string, featured: boolean) => void;
  pending: boolean;
}

const FeaturedChangesContext = createContext<FeaturedChangesValue | null>(null);

export function useFeaturedChanges() {
  const value = useContext(FeaturedChangesContext);
  if (!value) {
    throw new Error("useFeaturedChanges must be used inside FeaturedChanges");
  }
  return value;
}

export default function FeaturedChanges({
  children,
}: {
  children: React.ReactNode;
}) {
  const [staged, setStaged] = useState<Record<string, boolean>>({});
  const [pending, startTransition] = useTransition();
  const count = Object.keys(staged).length;

  const shown = useCallback(
    (id: string, featured: boolean) => staged[id] ?? featured,
    [staged],
  );

  const toggle = useCallback((id: string, featured: boolean) => {
    setStaged((current) => {
      const target = !(current[id] ?? featured);
      const next = { ...current };
      if (target === featured) delete next[id];
      else next[id] = target;
      return next;
    });
  }, []);

  // A reload or closing the tab would silently drop staged stars. Not while
  // they are being saved; see useDirtyGuard.
  useEffect(() => {
    if (count === 0 || pending) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [count, pending]);

  function apply() {
    const changes = Object.entries(staged).map(([id, featured]) => ({
      id,
      featured,
    }));
    startTransition(async () => {
      let result;
      try {
        result = await setProductsFeatured(changes);
      } catch {
        // Lost the network or died mid-request: keep the stars staged so
        // pressing Apply again retries exactly the same set.
        toast.error(ACTION_FAILED_MESSAGE);
        return;
      }
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      // Cleared in the same transition as the refreshed rows arrive, so the
      // stars never flash back to their old state in between.
      startTransition(() => setStaged({}));
      toast.success(result.message);
      showWarning(result.warning);
    });
  }

  const value = useMemo(
    () => ({ shown, toggle, pending }),
    [shown, toggle, pending],
  );

  return (
    <FeaturedChangesContext.Provider value={value}>
      {count > 0 && (
        <div
          role="status"
          className="border-border bg-card sticky top-16 z-20 flex flex-col items-center justify-between gap-4 border px-6 py-4 shadow-[0px_12px_32px_rgba(26,26,26,0.06)] sm:flex-row md:top-4"
        >
          <p className="text-sm">
            {count} unsaved {count === 1 ? "change" : "changes"} to the homepage
            selection
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setStaged({})}
              className="rounded-none text-xs tracking-widest uppercase"
            >
              Discard
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={apply}
              className="rounded-none px-6 text-xs tracking-widest uppercase"
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Apply changes
            </Button>
          </div>
        </div>
      )}
      {children}
    </FeaturedChangesContext.Provider>
  );
}
