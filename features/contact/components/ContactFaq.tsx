import { Plus } from "lucide-react";

/**
 * The four questions a first-time cash-on-delivery buyer actually asks before
 * ordering, answered here so they never have to become a message.
 *
 * Every answer is checked against something real: payment terms from the
 * product itself, the 64 districts from `features/checkout/lib/delivery.ts`,
 * the all-sales-final policy from /returns and /terms, and tracking from the
 * shipped `/track` route. The delivery window is the one figure that lives
 * nowhere in code, so it is the owner's stated 5 to 7 business days and must
 * be changed here if the courier arrangement changes.
 *
 * Native <details>. An accordion is one of the few widgets the platform
 * already ships correctly, so this needs no client JavaScript and works
 * keyboard-first for free.
 */
const QUESTIONS = [
  {
    question: "How long does delivery take?",
    answer:
      "5 to 7 business days. We call to confirm every order before it is prepared, so keep the phone you ordered with to hand.",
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
    question: "Can I return something?",
    answer:
      "Please check the piece at your door before you pay — if anything is wrong, refuse the delivery and it comes back to us at no cost to you. Once an order has been delivered and paid for, the sale is final.",
  },
  {
    question: "Where is my order?",
    answer:
      "Track it with your order number and the phone number you ordered with. You do not need an account for this.",
  },
];

export default function ContactFaq() {
  return (
    <section
      aria-labelledby="faq-heading"
      className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16"
    >
      <div>
        <p className="chrome-label text-muted-foreground">(03) — Answers</p>
        <h2
          id="faq-heading"
          className="chrome-display mt-3 text-[clamp(2.2rem,3.8vw,4.5rem)]"
        >
          Common questions
        </h2>
      </div>

      <div className="border-border border-t">
        {QUESTIONS.map((item, i) => (
          <details key={item.question} className="border-border group border-b">
            <summary className="focus-visible:outline-foreground flex cursor-pointer list-none items-start gap-4 py-6 transition-opacity duration-(--motion-quick) hover:opacity-70 focus-visible:outline-2 focus-visible:-outline-offset-2 md:gap-6 [&::-webkit-details-marker]:hidden">
              <span className="chrome-label text-muted-foreground w-6 shrink-0 pt-1.5 tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="chrome-display flex-1 text-[clamp(1.25rem,2.2vw,1.75rem)] leading-[0.95]">
                {item.question}
              </span>
              <Plus
                aria-hidden="true"
                strokeWidth={1.5}
                className="mt-0.5 size-5 shrink-0 transition-transform duration-(--motion-quick) group-open:rotate-45"
              />
            </summary>
            <p className="font-plain max-w-[60ch] pb-7 pl-10 text-[15px] leading-relaxed text-white/70 md:pl-12">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
