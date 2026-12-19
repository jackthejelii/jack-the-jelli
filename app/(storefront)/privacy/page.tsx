import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import LegalDocument from "@/features/legal/components/LegalDocument";
import { VERIFICATION_CODE_MINUTES } from "@/features/auth/lib/verification-code";
import { LEGAL_INFO } from "@/features/legal/lib/legal-info";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "What Jack The Jelli collects when you shop, why we hold it, who processes it, and how to ask for a copy or its deletion.",
  alternates: { canonical: "/privacy" },
};

/**
 * Required before Google will publish the OAuth consent screen, but written to
 * describe what the app genuinely does — the checkout fields in
 * models/Order.ts, the Better Auth collections, and the third parties listed
 * on the page. Keep it in step with the code: if a new field or a new
 * third-party service appears, it belongs here too.
 */
export default async function PrivacyPolicyPage() {
  // Contact details are shop settings now — the owner can change the published
  // address or number from /admin/settings without a deploy. `legalName` stays
  // on LEGAL_INFO: the legal entity a customer contracts with is not something
  // an admin form should be able to rewrite.
  const { contactEmail, contactPhone, address } = await getSettings();

  return (
    <LegalDocument
      title="Privacy Policy"
      intro="What we collect when you shop with us, why we hold it, and how to ask for it back."
    >
      <h2>Who we are</h2>
      <p>
        {LEGAL_INFO.legalName} sells faux leather goods at jackthejelli.com and
        decides how the information described below is used. We respect your
        privacy and are committed to protecting the personal information you
        share with us. You can reach us at{" "}
        <a href={`mailto:${contactEmail}`}>{contactEmail}</a> or {contactPhone},
        or write to us at {address}.
      </p>

      <h2>What we collect</h2>

      <h3>When you place an order</h3>
      <p>
        Checkout does not require an account. To deliver an order and confirm it
        by phone we ask for your full name, phone number, delivery address
        (division, district, upazila or thana, and street) and any delivery
        notes you choose to add. An email address is optional. If you leave it
        blank while logged in, we use the one on your account. We use it to send
        your order confirmation and, in hashed form, to measure our advertising
        as described under &ldquo;While you browse&rdquo;.
      </p>
      <p>
        We also store the order itself: the items, quantities, prices at the
        time of purchase, any discount and the discount code you used, delivery
        fee, total, and the record of how the order moved from placed to
        delivered.
      </p>

      <h3>When you create an account</h3>
      <p>
        An account stores your name, your email address, a phone number if you
        give one, and (if you register with a password) a cryptographic hash of
        that password. We never store the password itself. If you log in with
        Google instead, Google tells us your name, email address and profile
        picture; we request nothing more, and we never gain access to your
        Gmail, contacts or Drive. Each login is stored with your browser details
        and, where available, your IP address.
      </p>
      <p>
        If you register with a password, we email you a 6-digit code and ask you
        to enter it before you can log in, so that an account cannot be created
        in your name against an address you do not control. The code works for{" "}
        {VERIFICATION_CODE_MINUTES} minutes and we store it only in scrambled
        (hashed) form.
      </p>

      <h3>When you contact us</h3>
      <p>
        The contact form asks for your name, email address and message, and a
        phone number if you want to give one. We store the message and email a
        copy to ourselves so we can reply.
      </p>

      <h3>While you browse</h3>
      <p>
        Your basket and recent searches are kept in your own browser&rsquo;s
        storage. If you are logged in, the basket is also saved to your account,
        so it follows you between devices. Logging out clears the basket held on
        that device.
      </p>
      <p>
        Our own cookies are few: login cookies that sign you in and keep you
        signed in, and a receipt cookie, kept for one day, that lets this
        browser show the order you have just placed.
      </p>
      <p>
        We also use Google Analytics and the Meta Pixel. They set their own
        cookies so we can see how the shop is used (which pages are visited,
        what is added to a basket, which orders are placed) and measure whether
        our advertising on Facebook and Instagram works. They receive the pages
        you visit, the products you view, add to your basket and order, the
        order number and value, clicks on our phone and Instagram links, and
        technical details such as your IP address and browser. If you use a
        discount code on an order, Google Analytics also receives the code; Meta
        does not. Meta receives the full page address, including anything you
        search for in the shop. We do not send them your name, address, phone
        number or email through these browser trackers.
      </p>
      <p>
        You can block them in your browser settings or with an ad or tracker
        blocker, and the shop works the same without them. Blocking them does
        not stop the order report described next, because our server sends it.
      </p>
      <p>
        When you place an order, our server tells Meta about it: the order
        number, the items and their value, the time, your IP address and browser
        details, Meta&rsquo;s cookie and ad-click IDs if there are any, and
        hashed (scrambled) copies of your phone number, your country and your
        email address, if you gave one or have one on your account. Meta uses
        this to match the order to an account it already knows and to an ad you
        may have seen.
      </p>
      <p>
        If you arrive by a link that carries campaign tags or a Facebook or
        Google click ID (for example from one of our ads), we keep those in your
        browser for 30 days, with the time, the page you landed on and the site
        you came from. If you order in that time, we save them with your order,
        so we know which campaigns bring customers. The Facebook click ID may
        also go to Meta in the order report above.
      </p>

      <h2>How we use it</h2>
      <p>We use your information to:</p>
      <ul>
        <li>process your order and confirm it with you by phone;</li>
        <li>arrange delivery, and let the courier reach you;</li>
        <li>send your order confirmation and any message about that order;</li>
        <li>answer you when you contact us for support;</li>
        <li>run your account, if you have one;</li>
        <li>
          measure how the shop is used and whether our advertising works, as
          described under &ldquo;While you browse&rdquo;;
        </li>
        <li>keep the records a business is expected to keep.</li>
      </ul>

      <h2>Payment</h2>
      <p>
        <strong>
          We take cash on delivery only, so we never ask for and never hold card
          numbers, bank details or mobile-wallet credentials.
        </strong>{" "}
        Payment is handled in person, by the courier, at your door — there is no
        payment gateway on this website and no card data for anyone, us
        included, to store.
      </p>

      <h2>Who else processes it</h2>
      <p>
        We keep the list of third parties short. Each one is here for the
        purpose named. Google and Meta may also use what they receive under
        their own terms and privacy policies.
      </p>
      <ul>
        <li>
          <strong>Cloudflare</strong>: hosts the website and keeps standard
          server logs.
        </li>
        <li>
          <strong>MongoDB Atlas</strong>: stores orders, accounts, baskets and
          contact messages.
        </li>
        <li>
          <strong>Resend</strong>: sends order confirmations, email verification
          and password-reset messages, and passes contact messages to us.
        </li>
        <li>
          <strong>Google</strong>: if you choose to log in with Google, and
          Google Analytics, which measures how the shop is used.
        </li>
        <li>
          <strong>Meta</strong> (Facebook and Instagram): the Meta Pixel, and
          the order report described above, to measure our advertising.
        </li>
        <li>
          <strong>Cloudinary</strong>: serves our product photographs. We do not
          send it your orders or contact details.
        </li>
        <li>
          <strong>Our delivery courier</strong>: receives your name, phone
          number and address, because it cannot deliver without them.
        </li>
      </ul>
      <p>We do not sell, rent or trade your personal information.</p>

      <h2>How long we keep it</h2>
      <p>
        Order records, including any campaign details saved with them, are kept
        as business and accounting records. Account details are kept until you
        ask us to delete the account. If an account is deleted, its past orders
        are detached from it but keep the name, phone number, address and any
        email they were placed with, as records of the sale. Contact messages
        are not deleted automatically; you can ask us to delete yours.
      </p>

      <h2>Your choices</h2>
      <p>
        Write to us at <a href={`mailto:${contactEmail}`}>{contactEmail}</a> to
        ask for a copy of what we hold about you, to correct something that is
        wrong, or to have your account deleted. We will ask a question or two to
        confirm the request comes from you.
      </p>
      <p>
        You can see your own orders at any time from your account, or look up a
        single order at <a href="/track">jackthejelli.com/track</a> using its
        order number and the phone number it was placed with.
      </p>

      <h2>How we protect it</h2>
      <p>
        The site is served over HTTPS, passwords are stored only as hashes, and
        access to the admin dashboard is restricted to named accounts. No system
        is perfect, and we will tell affected customers promptly if something
        goes wrong.
      </p>

      <h2>Children</h2>
      <p>
        This shop is intended for adults. We do not knowingly collect
        information from children under 18.
      </p>

      <h2>Changes</h2>
      <p>
        If this policy changes we will update the date at the top of this page.
        Material changes will be explained here rather than made quietly.
      </p>
    </LegalDocument>
  );
}
