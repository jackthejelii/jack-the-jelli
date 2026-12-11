import type { Metadata } from "next";
import ChromeField from "@/features/homepage/components/ChromeField";
import ContactChannels from "@/features/contact/components/ContactChannels";
import ContactFaq from "@/features/contact/components/ContactFaq";
import ContactForm from "@/features/contact/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Send Jack The Jelli a message and we will reply within 24 hours, or call us. Answers to the common questions about delivery, payment and returns.",
  alternates: { canonical: "/contact" },
};

/**
 * Public by design, and deliberately reachable without an order: most of the
 * questions this page answers are asked before anyone buys anything.
 *
 * The order is the whole argument. The form comes first because it is the one
 * route that works at any hour and needs nothing of the visitor but typing;
 * the answers come next, because a question already answered never has to be
 * asked; the phone and the Instagram account come last, for the two cases the
 * first two cannot serve.
 *
 * Chrome comes from the storefront layout, so this stays a route entrypoint.
 */
export default function ContactPage() {
  return (
    <div className="pb-32">
      {/* Hero band: the homepage's liquid-chrome frame, cut down to a header.
          No scroll reveal anywhere on the page: the heading and the form are
          the page's whole purpose, and an entrance that waits on an observer
          is one that can fail to appear. */}
      <div className="px-2 pt-26 md:px-3 md:pt-27">
        <header className="chrome-frame flex min-h-[52svh] flex-col justify-end md:min-h-[60svh]">
          <ChromeField seed={0.23} className="absolute inset-0" />
          <div className="chrome-shade" />
          <div className="chrome-grain" />
          <div className="relative z-10 flex flex-col gap-6 p-4 md:flex-row md:items-end md:justify-between md:p-6">
            <div>
              <p className="chrome-label text-white/80">(01) — Contact</p>
              <h1 className="chrome-display mt-3 text-[clamp(3.4rem,11vw,10rem)] text-white">
                Get In Touch
              </h1>
            </div>
            <p className="font-plain max-w-xs text-[15px] leading-relaxed text-white/80 md:mb-2 md:text-right">
              Write to us below and we will reply within 24 hours.
            </p>
          </div>
        </header>
      </div>

      <div className="mx-auto max-w-[1500px] px-4 md:px-6">
        <section
          aria-labelledby="write-heading"
          className="mt-20 grid gap-10 md:mt-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16"
        >
          <div>
            <p className="chrome-label text-muted-foreground">
              (02) — Write to us
            </p>
            <h2
              id="write-heading"
              className="chrome-display mt-3 text-[clamp(2.2rem,3.8vw,4.5rem)]"
            >
              Send a message
            </h2>
            <p className="font-plain mt-5 max-w-sm text-[15px] leading-relaxed text-white/65">
              Questions about an order, a piece, or delivery to your district.
            </p>
          </div>
          <ContactForm />
        </section>

        <div className="mt-24 md:mt-36">
          <ContactFaq />
        </div>

        <div className="mt-24 md:mt-36">
          <ContactChannels />
        </div>
      </div>
    </div>
  );
}
