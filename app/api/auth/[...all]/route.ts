import { auth, hasFreshCookieCache } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { getSessionCookie } from "better-auth/cookies";
import { toNextJsHandler } from "better-auth/next-js";

const handler = toNextJsHandler(auth);

/**
 * Session lookups that provably need no database, so opening a MongoDB
 * connection for them — a full DNS + TLS + SCRAM handshake on Workers, most of
 * a Free-plan request's CPU — buys nothing. They are also the most frequent
 * calls this route gets: every page view makes one.
 *
 *  - No session cookie: get-session returns `null` straight after failing to
 *    read it, before any adapter call (better-auth/dist/api/routes/session.mjs).
 *  - A fresh session cookie cache (lib/auth.ts): get-session answers from the
 *    signed cookie without the adapter.
 *
 * Everything else — sign-in, sign-up, OAuth callbacks, verify-email,
 * sign-out, a session whose cache has lapsed — connects first, as before.
 */
async function needsNoDatabase(request: Request): Promise<boolean> {
  if (!new URL(request.url).pathname.endsWith("/get-session")) return false;
  if (!getSessionCookie(request)) return true;
  return hasFreshCookieCache(request.headers);
}

// Better Auth reads the current request's database connection synchronously
// (see lib/auth.ts), so open it before handing the request over.
export async function GET(request: Request) {
  if (await needsNoDatabase(request)) {
    const response = await handler.GET(request);
    // Better Auth turns a failure into a 500 rather than throwing. The only
    // one expected here is the cache lapsing between the check above and the
    // lookup, which then needs the database: retry the (bodiless) GET with it.
    if (response.status < 500) return response;
  }
  await connectDB();
  return handler.GET(request);
}

export async function POST(request: Request) {
  await connectDB();
  return handler.POST(request);
}
