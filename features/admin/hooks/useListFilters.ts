"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";

/**
 * The search box and filter behind the orders and customers lists. Both live
 * in the URL, and the box only reaches it on submit (or on being emptied):
 * every change re-renders the whole admin page on the Worker, so typing must
 * not cost a request.
 */
export function useListFilters(filterParam: string) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const currentQ = searchParams.get("q") ?? "";
  const [search, setSearch] = useState(currentQ);
  const [syncedQ, setSyncedQ] = useState(currentQ);

  // The URL only changes once the new list arrives. Until then, this holds the
  // params last asked for, and every q asked for along the way.
  const [inFlight, setInFlight] = useState<{
    params: string;
    queries: string[];
  } | null>(null);

  // Re-sync the box when the URL changes from elsewhere (back button, a reset
  // link), but not when our own search lands: the box may have been typed in
  // since. Adjusted during render rather than in an effect, which would be a
  // cascading render.
  if (currentQ !== syncedQ) {
    setSyncedQ(currentQ);
    if (!inFlight?.queries.includes(currentQ)) setSearch(currentQ);
  }
  if (inFlight && !isPending) setInFlight(null);

  /** Changes build on what was last asked for, so none undoes another. */
  const latestParams = () =>
    new URLSearchParams(inFlight?.params ?? searchParams.toString());

  const navigate = (params: URLSearchParams) => {
    // Or you can land on page 4 of a two-page result.
    params.delete("page");
    setInFlight({
      params: params.toString(),
      queries: [...(inFlight?.queries ?? []), params.get("q") ?? ""],
    });
    startTransition(() => router.replace(`?${params.toString()}`));
  };

  const applySearch = (q: string) => {
    const params = latestParams();
    if (q === (params.get("q") ?? "")) return;
    if (q) params.set("q", q);
    else params.delete("q");
    navigate(params);
  };

  const changeSearch = (value: string) => {
    setSearch(value);
    if (value === "") applySearch("");
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = search.trim();
    setSearch(q);
    applySearch(q);
  };

  const setFilter = (value: string) => {
    const params = latestParams();
    if (value === "all") params.delete(filterParam);
    else params.set(filterParam, value);
    navigate(params);
  };

  return {
    search,
    changeSearch,
    submitSearch,
    filter: searchParams.get(filterParam) ?? "all",
    setFilter,
    isPending,
  };
}
