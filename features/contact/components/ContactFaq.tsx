import { Plus } from "lucide-react";
import { getSettings } from "@/lib/settings";

/**
 * The four questions a first-time cash-on-delivery buyer actually asks before
 * ordering, answered here so they never have to become a message.
 *
 * Every answer is checked against something real: payment terms from the
 * product itself, the 64 districts from `features/checkout/lib/delivery.ts`,
 * the exchange policy from /returns, /shipping and /terms, and tracking from
 * the shipped `/track` route. The delivery window comes from shop settings
 * (`getSettings()`, a cached read), the same figures checkout quotes.
 *
 * Native <details>. An accordion is one of the few widgets the platform
 * already ships correctly, so this needs no client JavaScript and works
 * keyboard-first for free.
 *
 * Server component. Only app/(storefront)/contact/page.tsx renders it.
 */
export default async function ContactFaq() {
  const { deliveryDaysMin, deliveryDaysMax } = await getSettings();

  const QUESTIONS = [
    {
      question: "How long does delivery take?",
      answer: `${deliveryDaysMin} to ${deliveryDaysMax} business days. We call to confirm every order before it is prepared, so keep the phone you ordered with to hand.`,
    },
    {
      question: "How do I pay?",
      answer:
        "Cash on delivery, always. You pay the courier when the order reaches you, so nothing leaves your hands before the piece does.",
    },
    {
      question: "Do you deliver outside Dhaka?",
      answer:
        "Yes, to all 64 districts. The delivery fee is set by the district you choose at checkout, and you see it before you confirm.",
    },
    {
      question: "Can I exchange or return something?",
      answer:
        "Check the piece while the delivery person is still at your door. If anything is wrong, hand it back then and we will exchange it or cancel the order at no cost to you. Once the delivery person has left, the sale is final: no exchanges, returns or refunds.",
    },
    {
      question: "Where is my order?",
      answer:
        "Track it with your order number and the phone number you ordered with. You do not need an account for this.",
    },
  ];

  return (
    <section
      aria-labelledby="faq-heading"
      className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16"
    >
      <div>
        <h2
          id="faq-heading"
          className="chrome-display text-[clamp(2.2rem,3.8vw,4.5rem)]"
        >
          Common questions
        </h2>
      </div>

      <div className="border-border border-t">
        {QUESTIONS.map((item) => (
          <details key={item.question} className="border-border group border-b">
            <summary className="focus-visible:outline-foreground flex cursor-pointer list-none items-start gap-4 py-6 transition-opacity duration-(--motion-quick) hover:opacity-70 focus-visible:outline-2 focus-visible:-outline-offset-2 md:gap-6 [&::-webkit-details-marker]:hidden">
              <span className="chrome-display flex-1 text-[clamp(1.25rem,2.2vw,1.75rem)] leading-[0.95]">
                {item.question}
              </span>
              <Plus
                aria-hidden="true"
                strokeWidth={1.5}
                className="mt-0.5 size-5 shrink-0 transition-transform duration-(--motion-quick) group-open:rotate-45"
              />
            </summary>
            <p className="font-plain max-w-[60ch] pb-7 text-[15px] leading-relaxed text-white/70">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
