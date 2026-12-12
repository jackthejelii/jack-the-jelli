/**
 * Every page in this group resolves the session before it can decide what to
 * render — several redirect a signed-in visitor straight back out — so all of
 * them have a real gap to cover. One file at the group level serves the lot.
 *
 * It renders inside app/(auth)/layout.tsx, so the chrome brand band and the
 * mark are already painted; only the form column is stood in for. Under
 * Cache Components that shell is prerendered, which is why this boundary
 * exists at all: it is what lets the static half ship before the session
 * round trip has finished.
 */
const FIELDS = 2;

export default function AuthLoading() {
  return (
    <div className="flex w-full max-w-md flex-col gap-10" aria-hidden>
      <div className="flex flex-col gap-5">
        <div className="chrome-skeleton h-3 w-28" />
        <div className="chrome-skeleton h-14 w-64" />
      </div>

      <div className="flex flex-col gap-6">
        {Array.from({ length: FIELDS }).map((_, index) => (
          <div key={index}>
            <div className="chrome-skeleton h-3 w-20" />
            <div className="chrome-skeleton mt-3 h-12 w-full" />
          </div>
        ))}
      </div>

      <div className="chrome-skeleton h-14 w-full" />
      <div className="chrome-skeleton h-14 w-full opacity-60" />
    </div>
  );
}
