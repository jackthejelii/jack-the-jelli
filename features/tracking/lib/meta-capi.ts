import "server-only";

import { cookies, headers } from "next/headers";
import type { IOrderItem } from "@/models";
import { SITE_URL } from "@/lib/site";
import {
  CURRENCY,
  PRODUCTION_HOST,
  PURCHASE_EVENT_NAME,
  purchaseEventId,
  purchaseValue,
  type Attribution,
} from "@/features/tracking/lib/constants";
import {
  normalizeEmail,
  normalizePhoneBD,
  sha256Hex,
} from "@/features/tracking/lib/hash";

// Server-side Meta Conversions API Purchase (tracking-plan.md §5).
//
// The browser Pixel already sends Purchase from /checkout/success; this is the
// server copy that survives ad blockers. Meta keeps one of the two because
// both carry the same event name and event ID (see constants.ts).
//
// Runs only on Cloudflare Workers / Node through `fetch` and Web Crypto.
//
// Hard rules: this must never affect an order. buildPurchaseContext() is only
// called after the order is committed, and sendMetaPurchase() never rejects.
// Never log the token, the hashes, the IP or the user agent.

/**
 * Graph API version, pinned. v27.0 was the latest listed on Meta's Graph API
 * changelog (developers.facebook.com/docs/graph-api/changelog) on 2026-12-15.
 * Bump deliberately; each version is supported for about two years.
 */
export const META_GRAPH_VERSION = "v27.0";

/** Give up on Meta after this long. Runs inside after(), so nobody waits. */
const SEND_TIMEOUT_MS = 5000;

/** What the request knew about the buyer, read while it was still in scope. */
export type PurchaseContext = {
  token: string;
  pixelId: string;
  testEventCode?: string;
  clientIp?: string;
  userAgent?: string;
  referer?: string;
  fbp?: string;
  fbc?: string;
};

export type CapiOrder = {
  orderNumber: string;
  committedAt: Date;
  /** Canonical `01XXXXXXXXX` (normalizeBdPhone). */
  phoneKey: string;
  email?: string;
  summary: {
    items: IOrderItem[];
    subtotal: number;
    discount?: { amount: number };
  };
  attribution?: Attribution;
};

function devNote(message: string) {
  if (process.env.NODE_ENV !== "production") console.info(`[capi] ${message}`);
}

/**
 * Reads cookies and headers for the CAPI event. Must be called inside the
 * Server Action, before after(): request APIs belong to the request.
 *
 * Returns null — and nothing is sent — when the token or Pixel ID is missing,
 * or when the request is not for the live host and no META_TEST_EVENT_CODE is
 * set, so local and preview orders never land in the live dataset untagged.
 */
export async function buildPurchaseContext(): Promise<PurchaseContext | null> {
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  if (!token || !pixelId) {
    devNote("skipped: META_CAPI_ACCESS_TOKEN or Pixel ID not set");
    return null;
  }

  const headerList = await headers();
  const testEventCode = process.env.META_TEST_EVENT_CODE || undefined;
  const host = (headerList.get("host") ?? "")
    .split(":")[0]
    .trim()
    .toLowerCase();
  if (host !== PRODUCTION_HOST && !testEventCode) {
    devNote("skipped: not the production host and no META_TEST_EVENT_CODE");
    return null;
  }

  const cookieStore = await cookies();
  const clientIp =
    headerList.get("cf-connecting-ip")?.trim() ||
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    undefined;

  return {
    token,
    pixelId,
    testEventCode,
    clientIp,
    userAgent: headerList.get("user-agent") || undefined,
    referer: headerList.get("referer") || undefined,
    fbp: cookieStore.get("_fbp")?.value || undefined,
    fbc: cookieStore.get("_fbc")?.value || undefined,
  };
}

/**
 * The `fbc` value when the Pixel never set its cookie (blocked, or it had not
 * loaded yet): rebuilt from the fbclid the arrival link carried, in Meta's
 * `fb.1.<click time ms>.<fbclid>` format.
 */
function fbcFromAttribution(attribution?: Attribution): string | undefined {
  if (!attribution?.fbclid) return undefined;
  const captured = attribution.capturedAt
    ? Date.parse(attribution.capturedAt)
    : NaN;
  const clickedAt = Number.isFinite(captured) ? captured : Date.now();
  return `fb.1.${clickedAt}.${attribution.fbclid}`;
}

/**
 * POSTs the Purchase to Meta. Never rejects: every failure becomes one
 * `[capi] Purchase failed` log line without the token or any customer data.
 */
export async function sendMetaPurchase(
  ctx: PurchaseContext,
  order: CapiOrder,
): Promise<void> {
  try {
    const { items } = order.summary;
    const [ph, em, externalId, country] = await Promise.all([
      sha256Hex(normalizePhoneBD(order.phoneKey)),
      order.email ? sha256Hex(normalizeEmail(order.email)) : undefined,
      sha256Hex(order.phoneKey),
      sha256Hex("bd"),
    ]);

    const fbc = ctx.fbc ?? fbcFromAttribution(order.attribution);

    // Mirrors the browser Pixel's Purchase (track.ts lineParams) exactly.
    const customData = {
      currency: CURRENCY,
      value: purchaseValue(order.summary),
      content_type: "product",
      content_ids: [...new Set(items.map((line) => String(line.product)))],
      contents: items.map((line) => ({
        id: String(line.product),
        quantity: line.qty,
        item_price: line.price,
      })),
      num_items: items.reduce((sum, line) => sum + line.qty, 0),
      order_id: order.orderNumber,
    };

    const body = {
      data: [
        {
          event_name: PURCHASE_EVENT_NAME,
          event_time: Math.floor(order.committedAt.getTime() / 1000),
          event_id: purchaseEventId(order.orderNumber),
          action_source: "website",
          event_source_url: ctx.referer ?? `${SITE_URL}/checkout`,
          user_data: {
            ph: [ph],
            ...(em ? { em: [em] } : {}),
            external_id: [externalId],
            country: [country],
            ...(ctx.clientIp ? { client_ip_address: ctx.clientIp } : {}),
            ...(ctx.userAgent ? { client_user_agent: ctx.userAgent } : {}),
            ...(ctx.fbp ? { fbp: ctx.fbp } : {}),
            ...(fbc ? { fbc } : {}),
          },
          custom_data: customData,
        },
      ],
      ...(ctx.testEventCode ? { test_event_code: ctx.testEventCode } : {}),
      // In the body, never the URL, so it can't end up in an access log.
      access_token: ctx.token,
    };

    const response = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${ctx.pixelId}/events`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      },
    );

    const result = (await response.json().catch(() => null)) as {
      events_received?: number;
      fbtrace_id?: string;
      error?: { message?: string; fbtrace_id?: string };
    } | null;

    if (!response.ok) {
      console.error(
        "[capi] Purchase failed",
        order.orderNumber,
        response.status,
        result?.error?.message ?? "no error message",
        result?.error?.fbtrace_id ?? result?.fbtrace_id,
      );
      return;
    }

    if (ctx.testEventCode) {
      console.info(
        "[capi] Purchase sent (test event)",
        order.orderNumber,
        result?.events_received,
      );
    }
  } catch (error) {
    console.error(
      "[capi] Purchase failed",
      order.orderNumber,
      "no response",
      error instanceof Error ? `${error.name}: ${error.message}` : "unknown",
    );
  }
}
