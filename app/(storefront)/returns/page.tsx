import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import LegalDocument from "@/features/legal/components/LegalDocument";

export const metadata: Metadata = {
  title: "Returns & Refunds",
  description:
    "Jack The Jelli exchanges are possible only while the delivery person is still at your door. Check your parcel then. Once they have left, the sale is final.",
  alternates: { canonical: "/returns" },
};

/**
 * The returns half of the two commerce documents a cash-on-delivery shop is
 * expected to publish — see the note in the shipping page for why both exist.
 *
 * This page used to promise a 7-day window, including change-of-mind refunds.
 * It no longer does. The policy: an exchange is possible only while the
 * delivery person is still at the door. Once they have left, no exchanges,
 * returns or refunds. The remedy is inspection at the door, before payment.
 * /terms and /shipping carry the same policy in the same words, and the three
 * must be changed together or the shop is publishing two policies.
 *
 * A page still lives here, rather than being deleted, because "Returns" is
 * what a shopper looks for in the nav and what a marketplace review checks
 * for. Saying plainly that there are none is the honest version of that page.
 */
export default async function ReturnsPolicyPage() {
  // Contact details are shop settings now — the owner can change the published
  // address or number from /admin/settings without a deploy. `legalName` stays
  // on LEGAL_INFO: the legal entity a customer contracts with is not something
  // an admin form should be able to rewrite.
  const { contactEmail, contactPhone, address } = await getSettings();

  return (
    <LegalDocument
      title="Returns &amp; Refunds"
      intro="Check the piece while the delivery person is still at your door. That is the only time an exchange is possible."
    >
      <h2>The short version</h2>
      <p>
        You pay the courier, in cash, at your door. Open the parcel and look at
        the piece <strong>before</strong> you hand over the money. If anything
        is wrong, hand it back while the delivery person is still there. We will
        exchange it or cancel the order, at no cost to you.{" "}
        <strong>
          Once the delivery person has left, the sale is final. No exchanges,
          returns or refunds.
        </strong>
      </p>

      <h2>Inspect before you pay</h2>
      <p>
        The courier can wait while you check. Look for the things that matter:
      </p>
      <ul>
        <li>
          <strong>Is it the piece you ordered</strong> — the right model, the
          right colour?
        </li>
        <li>
          <strong>Did it arrive undamaged</strong> — no crushing, tearing or
          water damage in transit?
        </li>
        <li>
          <strong>Is the workmanship sound</strong> — stitching, edges, card
          slots, the fold?
        </li>
      </ul>
      <p>
        If the answer to any of those is no, do not pay. Hand the parcel back
        while the delivery person is still there, and call us on {contactPhone}{" "}
        so we know to expect it back. We will send a replacement or cancel the
        order, whichever you prefer. You are not charged for a refused delivery,
        and you do not pay the return courier.
      </p>

      <h2>All sales are final once the delivery person has left</h2>
      <p>
        <strong>
          An exchange is possible only while the delivery person is still at
          your door.
        </strong>{" "}
        Once they have left, all sales are strictly final. We do not offer
        exchanges, returns or refunds after that point, including for change of
        mind.
      </p>
      <p>
        We know that is a firm line, so we would rather you took the extra
        minute at the door than discovered a problem afterwards. Nothing here
        limits any right you have under Bangladeshi consumer law.
      </p>

      <h2>About the material</h2>
      <p>
        Our pieces are made from premium synthetic (faux) leather. Colour,
        finish and small surface markings vary a little between pieces and
        between screens, so product photographs are representative rather than
        exact. That variation is a property of the material and is not a fault.
      </p>

      <h2>Cancelling before delivery</h2>
      <p>
        You can cancel any order at no cost before it has been dispatched — just
        call us on {contactPhone}. Because payment happens at the door,
        cancelling costs you nothing.
      </p>
      <p>
        After dispatch we cannot pull a parcel back from the courier, but you
        can still decline it when it arrives. Telling us in advance saves
        everyone the journey.
      </p>
      <p>
        This includes pre-orders: you can cancel one at no cost at any time
        before it is dispatched. When it arrives, the same rules apply as for
        any other order.
      </p>

      <h2>If something goes wrong anyway</h2>
      <p>
        Talk to us. If a piece fails in a way that looks like a genuine defect
        rather than wear, we would still like to hear about it — call{" "}
        {contactPhone}, email{" "}
        <a href={`mailto:${contactEmail}`}>{contactEmail}</a>, or use our{" "}
        <a href="/contact">contact page</a>, with your{" "}
        <strong>order number</strong> to hand. It is on your confirmation and on{" "}
        <a href="/track">the tracking page</a>. We make no promise of a refund
        here, and we will tell you honestly what we can do.
      </p>
      <p>
        Please do not send anything back before speaking to us. An unannounced
        parcel is one we cannot match to an order.
      </p>

      <h2>Questions</h2>
      <p>
        Write to us at {address}, call {contactPhone}, or email{" "}
        <a href={`mailto:${contactEmail}`}>{contactEmail}</a>. See also our{" "}
        <a href="/shipping">Shipping Policy</a> and our{" "}
        <a href="/terms">Terms of Service</a>.
      </p>
    </LegalDocument>
  );
}
