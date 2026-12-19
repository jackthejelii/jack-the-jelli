import type { useRouter } from "next/navigation";

const ADMIN_PATH = /^\/admin(?:[/?#]|$)/;

/**
 * Leaves the auth pages once a session exists. `path` must already be narrowed
 * by safeRedirectPath, so assign() can't become an open redirect.
 *
 * /admin gets a full document load. A soft navigation would carry the Meta
 * Pixel and gtag.js loaded on this (tracked) page into the whole admin
 * session, where ?q= search URLs hold customer phones and emails. The promise
 * never settles in that case, so the form that awaits it stays disabled until
 * the new document replaces it and a second click can't sign in again.
 */
export function finishSignIn(
  router: ReturnType<typeof useRouter>,
  path: string,
): void | Promise<void> {
  if (ADMIN_PATH.test(path)) {
    window.location.assign(path);
    return new Promise(() => {});
  }
  router.push(path);
  router.refresh();
}
