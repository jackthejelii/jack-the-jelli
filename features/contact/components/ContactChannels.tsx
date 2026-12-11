import { ArrowUpRight } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { formatBdPhone } from "@/features/orders/lib/phone";

interface Channel {
  label: string;
  /** The address itself, shown at full size. It is the content, not a caption. */
  value: string;
  detail: string;
  href: string;
  external: boolean;
}

/**
 * Two channels, not four. WhatsApp is gone from the product entirely, and the
 * email address came out because the form directly above it does the same job
 * without making anyone leave the page and open a mail client.
 *
 * What is left is the pair the form cannot replace: a number for someone who
 * wants to speak to a person now, and the account they probably arrived from.
 *
 * Rendered as rule-topped columns, like the homepage's nav, rather than cards.
 * Same information, but a card would frame each channel as an offer to
 * consider; a ruled column reads as a directory entry, which is what someone
 * looking for a phone number wants.
 *
 * A function of the shop's settings rather than a module constant: both the
 * number and the handle are editable from /admin/settings, and a constant
 * built at module load would be whichever values the server booted with.
 */
function channels(contactPhone: string, instagram: string): Channel[] {
  return [
    {
      label: "Phone",
      value: formatBdPhone(contactPhone),
      detail: "Speak to someone directly",
      href: `tel:${contactPhone}`,
      external: false,
    },
    {
      label: "Instagram",
      value: `@${instagram}`,
      detail: "Send us a DM",
      href: `https://instagram.com/${instagram}`,
      external: true,
    },
  ];
}

export default async function ContactChannels() {
  const { contactPhone, instagram } = await getSettings();
  const CHANNELS = channels(contactPhone, instagram);

  return (
    <nav
      aria-labelledby="channels-heading"
      className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16"
    >
      <div>
        <p className="chrome-label text-muted-foreground">(04) — Direct</p>
        <h2
          id="channels-heading"
          className="chrome-display mt-3 text-[clamp(2.2rem,3.8vw,4.5rem)]"
        >
          Rather talk to us
        </h2>
      </div>

      {/* Deliberately not wrapped in Reveal: a link that depends on an
          IntersectionObserver having run is a link that can fail to appear,
          which is the same reason the homepage keeps its CTAs outside it. */}
      <ul className="grid grid-cols-1 gap-10 sm:grid-cols-2 sm:gap-6">
        {CHANNELS.map((channel) => (
          <li key={channel.label} className="chrome-rule">
            <a
              href={channel.href}
              {...(channel.external
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              className="focus-visible:outline-foreground group flex h-full flex-col gap-6 pt-1 transition-opacity duration-(--motion-quick) hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              <span className="chrome-label flex items-center justify-between">
                {channel.label}
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 shrink-0 transition-transform duration-(--motion-quick) group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  strokeWidth={1.5}
                />
              </span>
              <span className="flex flex-col gap-2">
                <span className="font-plain text-[clamp(1.4rem,2.6vw,2rem)] leading-tight tracking-[-0.02em] break-all">
                  {channel.value}
                </span>
                <span className="chrome-label text-muted-foreground">
                  {channel.detail}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
