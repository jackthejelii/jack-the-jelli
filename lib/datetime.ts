/**
 * The shop's clock. Workers format in UTC and a browser in its own zone, so an
 * order placed at 02:36 on the 19th in Dhaka read as the 18th on one page and
 * the 19th on another. Every displayed order date goes through here so the
 * server render and the client render always produce the same string.
 *
 * `Intl` with a named zone rather than a hard-coded +6: same result today, and
 * the offset stays out of our code.
 */
export const SHOP_TIMEZONE = "Asia/Dhaka";

type DateInput = string | number | Date;

type OrderDateStyle = {
  /** "long" → December, "short" → Dec. */
  month?: "long" | "short";
  /** Defaults to true. */
  year?: boolean;
};

function format(value: DateInput, options: Intl.DateTimeFormatOptions) {
  return new Date(value).toLocaleString("en-GB", {
    timeZone: SHOP_TIMEZONE,
    ...options,
  });
}

/** e.g. "19 December 2026", or "19 Dec" with `year: false`. */
export function formatOrderDate(
  value: DateInput,
  { month = "long", year = true }: OrderDateStyle = {},
): string {
  return format(value, {
    day: "numeric",
    month,
    ...(year && { year: "numeric" }),
  });
}

/** e.g. "19 December 2026, 02:36". */
export function formatOrderDateTime(
  value: DateInput,
  { month = "long", year = true }: OrderDateStyle = {},
): string {
  return format(value, {
    day: "numeric",
    month,
    ...(year && { year: "numeric" }),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

/** The calendar year in Dhaka, for grouping order history. */
export function orderYear(value: DateInput): number {
  return Number(format(value, { year: "numeric" }));
}

/** YYMMDD of the Dhaka calendar day, for order numbers. */
export function dhakaDateStamp(value: DateInput = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: SHOP_TIMEZONE,
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  return `${read("year")}${read("month")}${read("day")}`;
}
