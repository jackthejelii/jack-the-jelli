// Brand terms shown on every product detail page. Kept here so the wording is
// edited in one place rather than inside the markup.

import { formatTaka } from "@/features/products/lib/format";

/** The fee half of the delivery line, which a pre-order shares. */
function feeCopy(fees: { feeInsideDhaka: number; feeOutsideDhaka: number }) {
  return `${formatTaka(fees.feeInsideDhaka)} in Dhaka, ${formatTaka(
    fees.feeOutsideDhaka,
  )} elsewhere in Bangladesh.`;
}

/** The normal delivery days don't apply to a pre-order. */
export function preorderShippingCopy(fees: {
  feeInsideDhaka: number;
  feeOutsideDhaka: number;
}): string {
  return `${feeCopy(fees)} Pre-orders are delivered within one month.`;
}

/**
 * The delivery line carries the actual charge, not just a duration.
 *
 * It takes the figures rather than importing them, because both are shop
 * settings now — a constant built at module load would be the fee the server
 * happened to boot with, not the fee the order will be priced at. A shopper
 * meeting a courier charge for the first time on the checkout page is the most
 * reliable abandonment cause in cash-on-delivery commerce, so this line has to
 * be right.
 *
 * Deliberately makes no free-delivery claim: the shop does not advertise one
 * on the product page even though a large enough order gets it.
 *
 * NOTE — this used to read "Delivered in 3 to 5 working days", a figure that
 * appeared nowhere else. `/shipping`, the contact FAQ and `LEGAL_INFO` all say
 * five to seven. Two different promises on two pages of the same shop is a
 * defect whichever one is right, so this now quotes the same window as
 * everything else.
 */
export function shippingCopy({
  feeInsideDhaka,
  feeOutsideDhaka,
  deliveryDaysMin,
  deliveryDaysMax,
}: {
  feeInsideDhaka: number;
  feeOutsideDhaka: number;
  deliveryDaysMin: number;
  deliveryDaysMax: number;
}): string {
  return `${feeCopy({ feeInsideDhaka, feeOutsideDhaka })} Delivered in ${deliveryDaysMin} to ${deliveryDaysMax} working days.`;
}

/**
 * The single strongest reassurance this brand has, and it used to appear
 * nowhere on the page where the decision is made. With no reviews, ratings or
 * order counts to point at, "you pay nothing until it is in your hand" is the
 * argument.
 */
export const PAYMENT_COPY =
  "Cash to the courier when it arrives. Nothing before.";

export const RETURNS_COPY =
  "Only while the delivery person is at your door. After that, no exchanges or returns.";
