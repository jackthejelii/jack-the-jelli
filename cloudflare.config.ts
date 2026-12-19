import { bindings, defineConfig, defineWorker } from "cf/config";

/**
 * The client's Cloudflare account ("Jackthejelii@gmail.com's Account").
 * Pinned so a deploy can never land in another account the author's login can
 * also see. Never change this without the client's say-so.
 */
const CLIENT_ACCOUNT_ID = "21dacd67731571dbce2e267586301883";

/**
 * Billing rule: everything here must stay on a plan that fails rather than
 * bills when a limit is hit — Workers Free, Workers KV (free daily limits),
 * Cloudflare Images Free (5,000 unique transformations/month, then error
 * 9422). Nothing uses R2, which is the one product on this
 * account that bills automatically over its free tier.
 */
export default defineConfig({
  accountId: CLIENT_ACCOUNT_ID,
  // A function so Previews (`vinext-cloudflare previews deploy`) can point at
  // their own resources. With isPreview false every value below is exactly
  // what production had before.
  worker: defineWorker(({ isPreview }) => ({
    name: "jack-the-jelli",
    // Wraps vinext's handler so each request gets its own DB connection.
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-09",
    // On by default from 2026-08-04; stated anyway because the MongoDB
    // driver needs node:net / node:tls from it.
    compatibilityFlags: ["nodejs_compat"],
    // Run next to MongoDB Atlas (AWS Mumbai). One database in a known region
    // is the case Cloudflare documents targeted placement for.
    placement: { region: "aws:ap-south-1" },
    // The shop's own domain (DNS on this account). www is not attached: a
    // zone Redirect Rule sends it to the apex, as Vercel did.
    domains: ["jackthejelli.com"],
    // The bare workers.dev URL stays off (the shop is served only on its own
    // domain), but workers.dev Preview URLs are on so a Preview gets a
    // shareable `<preview>-jack-the-jelli.<subdomain>.workers.dev` link.
    workersDev: false,
    previewUrls: true,
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
      // Page and data cache. Pinned to the namespace on the client account so
      // deploys reuse it instead of trying to create it again.
      // Previews get their own namespace ("jack-the-jelli-preview-cache") so
      // nothing a Preview renders can land in the live shop's cache.
      VINEXT_KV_CACHE: bindings.kv({
        id: isPreview
          ? "23cbdd0aa7d94c6ba725a62c89769ad4"
          : "79822d38f9784e9d8186579821675028",
      }),
      // Previews only: lets a client-review link browse the shop while the
      // live site is in maintenance (see isStorefrontClosed in lib/settings.ts).
      // Checkout still refuses orders. `false` leaves it off production.
      STOREFRONT_PREVIEW: isPreview ? bindings.text("1") : false,

      // Brakes on the public Server Actions, per visitor address, read by
      // createSharedRateLimiter (lib/rate-limit.ts). Counted by Cloudflare and
      // shared by every copy of the Worker in a location, which the old
      // in-memory counter was not. Workers Rate Limiting has no price of its
      // own and the account is on Workers Free, so this cannot bill. Windows
      // can only be 10 or 60 seconds. Keep each `limit` equal to the `max`
      // passed beside its binding name in the action file. Previews count in
      // their own namespaces so testing one never throttles the live shop.
      COUPON_RATE_LIMIT: bindings.rateLimit({
        namespace: isPreview ? "2001" : "1001",
        simple: { limit: 10, period: 60 },
      }),
      ORDER_RATE_LIMIT: bindings.rateLimit({
        namespace: isPreview ? "2002" : "1002",
        simple: { limit: 8, period: 60 },
      }),
      TRACK_RATE_LIMIT: bindings.rateLimit({
        namespace: isPreview ? "2003" : "1003",
        simple: { limit: 12, period: 60 },
      }),
      CONTACT_RATE_LIMIT: bindings.rateLimit({
        namespace: isPreview ? "2004" : "1004",
        simple: { limit: 4, period: 60 },
      }),

      // Runtime configuration. All declared as secrets so no value lives in
      // this file: locally they are read from .env.local, in production they
      // are set once per name in the dashboard (marketing/env-vars.md).
      // (NEXT_PUBLIC_* are also inlined into the browser bundle at build time
      // from the build environment.)
      MONGODB_URI: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      CLOUDINARY_API_SECRET: bindings.secret(),
      NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: bindings.secret(),
      NEXT_PUBLIC_CLOUDINARY_API_KEY: bindings.secret(),
      RESEND_API_KEY: bindings.secret(),
      RESEND_INBOUND_API_KEY: bindings.secret(),
      RESEND_INBOUND_SIGNING_SECRET: bindings.secret(),
      EMAIL_FROM: bindings.secret(),
      EMAIL_FROM_ORDERS: bindings.secret(),
      SUPPORT_EMAIL: bindings.secret(),
      SUPPORT_FORWARD_TO: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      DEV_INBOX: bindings.secret(),
      // Meta Conversions API token (server-side Purchase, see
      // features/tracking/lib/meta-capi.ts). Generated in Meta Events Manager
      // and set in the dashboard. A declared secret must exist before a deploy:
      // to ship without the token, remove this line and CAPI sends nothing.
      // META_TEST_EVENT_CODE is deliberately not declared: local testing only.
      META_CAPI_ACCESS_TOKEN: bindings.secret(),
    },
  })),
});
