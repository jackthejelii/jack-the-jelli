import Link from "next/link";
import Reveal from "@/components/layout/Reveal";
import InstagramIcon from "@/components/layout/InstagramIcon";
import { getSettings } from "@/lib/settings";

/**
 * The storefront footer (every page except `/`, which draws its own in
 * Homepage.tsx). Same layout as the homepage's: the brand name set big in the
 * display face, then three link columns under short white rules, then a
 * hairline and the sign-off.
 *
 * Async only to read the Instagram handle, which is a shop setting. The read
 * is cached, so the footer stays part of the prerendered shell.
 */
const COLUMNS = [
  {
    title: "Shop",
    links: [
      { href: "/collection", label: "Collection" },
      { href: "/category/flame-wallet", label: "Flame" },
      { href: "/category/regular-wallet", label: "Regular" },
      { href: "/track", label: "Track order" },
      { href: "/my-orders", label: "My orders" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/contact", label: "Contact" },
      { href: "/shipping", label: "Shipping" },
      { href: "/returns", label: "Returns" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
] as const;

export default async function Footer() {
  const { instagram } = await getSettings();

  return (
    <footer className="border-border mt-24 border-t md:mt-36">
      <Reveal className="mx-auto max-w-360 px-4 pt-16 pb-8 md:px-6">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <p className="chrome-display text-foreground/90 text-[clamp(2.4rem,6vw,5rem)]">
              Jack
              <br />
              The Jelli
            </p>
            <a
              href={`https://instagram.com/${instagram}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Jack The Jelli on Instagram, @${instagram}`}
              className="chrome-label text-foreground/60 hover:text-foreground focus-visible:outline-foreground ease-editorial mt-6 -ml-2 inline-flex items-center gap-2 p-2 transition-colors duration-(--motion-quick) focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <InstagramIcon className="size-4" />@{instagram}
            </a>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title} className="chrome-rule chrome-label">
              <p>{col.title}</p>
              {col.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-foreground/60 ease-editorial flex min-h-6 items-center transition-opacity duration-(--motion-quick) hover:opacity-55"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </div>

        <div className="chrome-label border-border text-foreground/60 mt-16 flex justify-between border-t pt-5">
          <span>© 2026 Jack The Jelli</span>
          <span>They&rsquo;re jelly of the gear</span>
        </div>
      </Reveal>
    </footer>
  );
}
