"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * `saving` stands the browser's "Leave site?" prompt down while a save is in
 * flight. vinext can answer a successful Server Action with a full page load
 * instead of an in-app refresh, before the form hears back. Prompting there
 * tells the operator that a change already saved is about to be lost.
 */
export function useDirtyGuard(saving = false) {
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty && !saving) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, saving]);

  const markDirty = useCallback(() => setIsDirty(true), []);
  const clearDirty = useCallback(() => setIsDirty(false), []);

  return { isDirty, markDirty, clearDirty };
}
