import { ObjectId, type Db, type MongoClient } from "mongodb";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { getCookieCache } from "better-auth/cookies";
import { emailOTP } from "better-auth/plugins/email-otp";
import { currentClient } from "@/lib/db";
import { sendPasswordResetEmail, sendVerificationCodeEmail } from "@/lib/email";
import { createRateLimiter } from "@/lib/rate-limit";
import { getUsersCollection } from "@/lib/users";
import {
  VERIFICATION_CODE_ATTEMPTS,
  VERIFICATION_CODE_LENGTH,
  VERIFICATION_CODE_MINUTES,
} from "@/features/auth/lib/verification-code";
import { claimGuestOrders } from "@/features/orders/lib/orders";

/**
 * Better Auth is built once, but on Cloudflare Workers each request has its
 * own MongoDB connection (see lib/db.ts). So the adapter gets stand-ins that
 * forward every property access to the *current* request's client and
 * database. Both of Better Auth's entry points — the /api/auth route handler
 * and lib/auth-guard.ts — `await connectDB()` before calling into it, which is
 * what makes the synchronous lookup below safe.
 *
 * Mongoose pins its own nested `mongodb` driver (~7.2) separately from this
 * repo's top-level `mongodb` (^7.4.0, what better-auth's types are built
 * against). Same driver at runtime, nominally distinct types — hence the casts.
 */
function forwardTo<T extends object>(current: () => T): T {
  return new Proxy({} as T, {
    get(_target, property) {
      const target = current();
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

const client = forwardTo(() => currentClient() as MongoClient);
const db = forwardTo(() => (currentClient() as MongoClient).db() as Db);

const SESSION_COOKIE_CACHE_SECONDS = 5 * 60;

/**
 * Everything the email-otp plugin mounts except /email-otp/verify-email. The
 * code proves an address once, after sign-up; it must never become a way to
 * log in, reset a password or change an email.
 *
 * - send-verification-otp would mail a code to an already verified account,
 *   and verify-email turns any valid code into a session: passwordless login
 *   by another name. Codes are requested through Better Auth's own
 *   /send-verification-email, which skips verified addresses.
 * - check-verification-otp answers USER_NOT_FOUND for unknown addresses.
 */
const DISABLED_OTP_PATHS = [
  "/email-otp/send-verification-otp",
  "/email-otp/check-verification-otp",
  "/sign-in/email-otp",
  "/email-otp/request-password-reset",
  "/forget-password/email-otp",
  "/email-otp/reset-password",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
];

/**
 * Codes per address, whoever is asking. The per-IP limits below are loose
 * because customers share carrier IPs; this is what stops an inbox being
 * flooded, and what keeps guessing hopeless (a handful of codes, a few tries
 * each, against a million combinations).
 */
const codeRequestLimited = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 6,
});

const CODE_REQUEST_PATHS = new Set([
  "/sign-up/email",
  "/send-verification-email",
]);

/**
 * How a verification in progress stores the password sent with its code.
 * Filled by the before hook, which can read the body, and used by
 * beforeEmailVerification, which runs once the code has proved right but
 * before the address counts as verified. Keyed by the request both are given.
 */
const passwordSetters = new WeakMap<
  Request,
  (userId: string) => Promise<void>
>();

function bodyEmail(body: unknown): string | null {
  const email = (body as { email?: unknown } | undefined)?.email;
  return typeof email === "string" ? email.trim().toLowerCase() : null;
}

export const auth = betterAuth({
  // Passing { client } (not just the Db) lets the adapter run transactions
  // on the same connection instead of opening a second one — the Atlas free
  // tier has a connection cap.
  database: mongodbAdapter(db, { client }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  session: {
    // A signed copy of the session rides along in a cookie for five minutes,
    // so a signed-in page view can answer "who is this?" without a database
    // round trip — and, via hasFreshCookieCache below, without opening a
    // MongoDB connection at all, which on Workers is the expensive part.
    //
    // The trade-off: for up to five minutes a session revoked *elsewhere*
    // (sign-out on another device, the revoke on password reset, a session
    // deleted by hand) still reads as signed in here. Signing out on this
    // device clears the cookie, so that is immediate. Roles are unaffected:
    // requireAdmin() and isAdmin() re-read `role` from the database on every
    // call and never trust the session's copy (§3.3).
    cookieCache: { enabled: true, maxAge: SESSION_COOKIE_CACHE_SECONDS },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    // Password reset is the recovery path for an account someone else may
    // already be inside; leaving their session alive (the default) defeats the
    // point of resetting.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail(user.email, url);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    // Anyone can sign up with anyone's address, so the password stored before
    // this point proves nothing about the inbox's owner. The one that survives
    // is the one typed by whoever entered the code. Throwing leaves the
    // address unverified.
    beforeEmailVerification: async (user, request) => {
      const setPassword = request && passwordSetters.get(request);
      if (!setPassword || user.emailVerified) {
        throw new APIError("BAD_REQUEST", { message: "Invalid OTP" });
      }
      await setPassword(user.id);
    },
    // No sendVerificationEmail here: the emailOTP plugin supplies it, and one
    // set here would win over the plugin's and bring the link back.
  },
  plugins: [
    emailOTP({
      overrideDefaultEmailVerification: true,
      otpLength: VERIFICATION_CODE_LENGTH,
      expiresIn: VERIFICATION_CODE_MINUTES * 60,
      allowedAttempts: VERIFICATION_CODE_ATTEMPTS,
      storeOTP: "hashed",
      disableSignUp: true,
      // Second lock behind DISABLED_OTP_PATHS: runs before a code is stored,
      // so a code for anything but verification can't exist at all.
      generateOTP: ({ type }) => {
        if (type !== "email-verification") {
          throw new APIError("BAD_REQUEST", { message: "Invalid code type" });
        }
        return undefined; // falls back to the plugin's own generator
      },
      sendVerificationOTP: async ({ email, otp, type }) => {
        if (type !== "email-verification") return;
        await sendVerificationCodeEmail(email, otp);
      },
    }),
  ],
  disabledPaths: DISABLED_OTP_PATHS,
  advanced: {
    ipAddress: {
      // Cloudflare sets cf-connecting-ip itself and a visitor can't forge it.
      // x-forwarded-for alone is not enough: a forged one arrives with two
      // addresses, Better Auth then gives up, and everyone in that position
      // shares a single rate-limit bucket. It stays as the fallback for
      // running outside Cloudflare.
      ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
    },
  },
  rateLimit: {
    customRules: {
      // The default for both is 3 a minute per IP. Bangladeshi carriers put
      // many phones behind one address, so a few customers signing up at once
      // would lock each other out. The real brakes are per code
      // (allowedAttempts) and per address (codeRequestLimited).
      "/email-otp/verify-email": { window: 60, max: 20 },
      "/send-verification-email": { window: 60, max: 10 },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Links mailed before codes replaced them. They carry no password, so
      // they can't verify anything now; the page asks for a code instead.
      if (ctx.path === "/verify-email") {
        throw ctx.redirect("/verify-email?error=link_replaced");
      }

      if (ctx.path === "/email-otp/verify-email") {
        // Checked before the code is looked at, so a refusal here says nothing
        // about the address and doesn't use up a try.
        const password = (ctx.body as { password?: unknown } | undefined)
          ?.password;
        const { minPasswordLength, maxPasswordLength } =
          ctx.context.password.config;
        if (
          !ctx.request ||
          typeof password !== "string" ||
          password.length < minPasswordLength ||
          password.length > maxPasswordLength
        ) {
          throw new APIError("BAD_REQUEST", {
            code: "INVALID_PASSWORD",
            message: `Enter a password of ${minPasswordLength} to ${maxPasswordLength} characters.`,
          });
        }
        passwordSetters.set(ctx.request, async (userId) => {
          const hash = await ctx.context.password.hash(password);
          await ctx.context.internalAdapter.updatePassword(userId, hash);
        });
        return;
      }

      if (!CODE_REQUEST_PATHS.has(ctx.path)) return;
      const email = bodyEmail(ctx.body);
      // Counted whether or not the address has an account, so it reveals
      // nothing about which do.
      if (email && codeRequestLimited(email)) {
        throw new APIError("TOO_MANY_REQUESTS", {
          message: "Too many requests. Please try again later.",
        });
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      // Only an address with a live code can answer "expired" or "too many
      // attempts", and sign-up sends no code to a registered address. Sign up,
      // guess four times, and the difference would say which it was. Every
      // refusal therefore looks like a plain wrong code; the form works out
      // the more helpful message from its own clock and count. A Response,
      // because a thrown error would keep the original status.
      if (
        ctx.path === "/email-otp/verify-email" &&
        ctx.context.returned instanceof APIError
      ) {
        return Response.json(
          { code: "INVALID_OTP", message: "Invalid OTP" },
          { status: 400 },
        );
      }

      if (ctx.path === "/sign-up/email") {
        const returned = ctx.context.returned as
          { user?: { id?: string } } | undefined;
        const email = bodyEmail(ctx.body);
        if (!returned?.user?.id || !email) return;

        const existing =
          await ctx.context.internalAdapter.findUserByEmail(email);
        // A brand-new account comes back with its real id; for an existing
        // address the id is made up.
        if (
          existing &&
          existing.user.id !== returned.user.id &&
          !existing.user.emailVerified
        ) {
          // Signing up again before entering the first code (a closed popup, a
          // lost email). Better Auth answers as if it worked but keeps the old
          // password and sends nothing. Send a code, and store the password
          // just typed so that logging in with it leads to the code step. Not
          // a security measure: see beforeEmailVerification for that.
          const hash = await ctx.context.password.hash(ctx.body.password);
          await ctx.context.internalAdapter.updatePassword(
            existing.user.id,
            hash,
          );
          await ctx.context.options.emailVerification?.sendVerificationEmail?.(
            { user: existing.user, url: "", token: "" },
            ctx.request,
          );
        }

        // Better Auth's stand-in user for a registered address is not shaped
        // like a real new one (the id format and the empty fields differ), so
        // the body alone would tell them apart. Nothing here needs it.
        return { token: null, user: null };
      }
    }),
  },
  account: {
    accountLinking: { enabled: false }, // manual linking only — see docs/archive/AUTH_IMPLEMENTATION_PLAN.md §3.2
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
  databaseHooks: {
    session: {
      create: {
        // Every sign-in creates a session, which makes this the one place that
        // reliably fires on sign-in however the user got there — password,
        // Google, or auto-sign-in after verification.
        after: async (session) => {
          try {
            const users = await getUsersCollection();
            const user = await users.findOne({
              _id: new ObjectId(session.userId),
            });
            // Only a verified address may claim orders: an unverified one
            // would let anyone sign up as someone else's email and inherit
            // their order history, address and phone number with it.
            if (!user?.emailVerified || !user.email) return;

            await claimGuestOrders(session.userId, user.email);
          } catch (error) {
            // Claiming past orders is a convenience. It must never be the
            // reason a sign-in fails.
            console.error("claimGuestOrders failed on sign-in", error);
          }
        },
      },
    },
  },
  user: {
    additionalFields: {
      phone: { type: "string", required: false, input: true },
      // input: false is the actual server-side enforcement that role can
      // never be self-assigned — see docs/archive/AUTH_IMPLEMENTATION_PLAN.md §3.1.
      role: { type: "string", defaultValue: "customer", input: false },
    },
  },
});

/**
 * Whether this request carries a session cookie cache Better Auth will accept
 * as is — validly signed, inside its five minutes, for an unexpired session.
 * That is exactly the case in which its get-session answers from the cookie
 * without touching the adapter (better-auth/dist/api/routes/session.mjs), so
 * the caller may skip opening a database connection for it.
 *
 * Only a hint: callers still fall back to connecting if the lookup fails, so a
 * cache that expires between this check and the real read costs a retry, not
 * an error. The cookie name follows Better Auth's own rule — `__Secure-` when
 * the base URL is https.
 */
export async function hasFreshCookieCache(headers: Headers): Promise<boolean> {
  try {
    const cached = await getCookieCache(headers, {
      secret: process.env.BETTER_AUTH_SECRET,
      isSecure: (process.env.BETTER_AUTH_URL ?? "").startsWith("https://"),
    });
    return cached != null;
  } catch {
    return false;
  }
}
