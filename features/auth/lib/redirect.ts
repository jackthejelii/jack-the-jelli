const FALLBACK = "/";

// Only used to give the WHATWG parser an origin to resolve against; the origin
// itself is thrown away, so the literal value is arbitrary.
const RESOLUTION_BASE = "http://redirect.invalid";

// The auth pages themselves: redirect=/login would loop straight back here.
const AUTH_PATHS =
  /^\/(login|register|forgot-password|reset-password|verify-email)(\/|$)/;

/**
 * Narrows a `?redirect=` value down to a same-origin path before anything
 * navigates to it. The parameter is attacker-controllable — a phishing link to
 * `/login?redirect=https://evil.example` would otherwise turn this app's own
 * sign-in page into an open redirect.
 *
 * Parsing against a throwaway base and re-serialising from `pathname`/`search`
 * does the narrowing in one step: a protocol-relative `//evil.example` (and the
 * `/\evil.example` variant browsers normalise to it) lands on a different
 * origin and is rejected, and tab/newline smuggling can't survive the round
 * trip because the parser strips those before they reach `pathname`.
 *
 * A repeated parameter (`?redirect=/a&redirect=/b`) arrives from Next as an
 * array; the first value is used and narrowed like any other.
 */
export function safeRedirectPath(
  param: string | string[] | undefined | null,
): string {
  const value = Array.isArray(param) ? param[0] : param;
  if (!value || !value.startsWith("/")) return FALLBACK;

  let url: URL;
  try {
    url = new URL(value, RESOLUTION_BASE);
  } catch {
    return FALLBACK;
  }
  if (url.origin !== RESOLUTION_BASE) return FALLBACK;

  const path = `${url.pathname}${url.search}`;
  // Dot segments can collapse into a protocol-relative result even though the
  // input passed the origin check: "/.//evil.example" and "/a/..//evil.example"
  // both resolve to the pathname "//evil.example", which a browser (or
  // redirect()) then reads as another host. Check the output, not the input:
  // no leading "//" or "/\", and it must still resolve to the same origin.
  if (/^[/\\][/\\]/.test(path) || !isSameOrigin(path)) return FALLBACK;
  return AUTH_PATHS.test(url.pathname) ? FALLBACK : path;
}

function isSameOrigin(path: string): boolean {
  try {
    return new URL(path, RESOLUTION_BASE).origin === RESOLUTION_BASE;
  } catch {
    return false;
  }
}

/** Carries a destination from one auth page to the next. */
export function withRedirect(authPath: string, redirectTo: string): string {
  return redirectTo === FALLBACK
    ? authPath
    : `${authPath}?redirect=${encodeURIComponent(redirectTo)}`;
}
