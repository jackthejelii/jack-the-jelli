/**
 * Better Auth reports a failure the server answered through `error`, but a
 * request that never completed (offline, dropped connection) rejects instead.
 * Uncaught, that skips the form's cleanup and leaves its button disabled on
 * "Logging in…" with no message. Chained as `.catch(toConnectionError)`, it
 * turns the rejection into the same `{ error }` shape the forms already handle.
 */
export function toConnectionError() {
  return {
    data: null,
    error: {
      code: "CONNECTION_FAILED",
      status: 0,
      statusText: "",
      message:
        "Couldn't reach the server. Check your connection and try again.",
    },
  };
}
