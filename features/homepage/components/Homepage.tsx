import { Suspense } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import AppLink from "@/components/layout/AppLink";
import Logo from "@/components/layout/Logo";
import UserMenu from "@/components/layout/UserMenu";
import CartButton from "@/features/cart/components/CartButton";
import ChromeField from "@/features/homepage/components/ChromeField";
import MobileMenu from "@/features/homepage/components/MobileMenu";
import ShowreelCard from "@/features/homepage/components/ShowreelCard";
import HomeDrop, {
  HomeDropSkeleton,
} from "@/features/homepage/components/HomeDrop";
import styles from "@/features/homepage/homepage.module.css";
import flameImage from "@/public/FlameWallet.jpg";
import regularImage from "@/public/RegularWallet.webp";

/**
 * The homepage (`/`, rendered from app/(home)/page.tsx).
 *
 * Direction: liquid iridescent chrome, glitch, heavy grotesk type on black,
 * small tracked uppercase labels under short white rules. Approved by the
 * client from the /test-homepage preview on 2026-12-11.
 *
 * It brings its own nav and footer, which is why `/` lives in the (home)
 * route group instead of (storefront): the storefront NavBar and Footer would
 * otherwise stack on top of this one. The account menu and cart button are
 * mounted in the hero nav below; the cart sheet itself is mounted by
 * app/(home)/layout.tsx. Styles come from homepage.module.css.
 */

const NAV = [
  {
    label: "Bangladesh",
    lines: ["Handmade in Bangladesh", "Cash on delivery, nationwide"],
  },
  {
    label: "Shop",
    links: [
      { href: "/collection", text: "Collection" },
      { href: "/collection?category=flame-wallet", text: "Flame" },
      { href: "/track", text: "Track order" },
    ],
  },
  {
    label: "Info",
    links: [
      { href: "/contact", text: "Contact" },
      { href: "/shipping", text: "Shipping" },
      { href: "/returns", text: "Returns" },
    ],
  },
];

const TICKER = [
  "Flame Bifold",
  "Hand-embossed",
  "Cash on delivery",
  "Made in Bangladesh",
  "They're jelly of the gear",
  "Faux leather",
];

export default function Homepage() {
  return (
    <div className={styles.root}>
      {/* ================================================================ HERO */}
      <div className="p-2 md:p-3">
        <header
          className={`${styles.heroFrame} h-[calc(100dvh-1rem)] min-h-[620px] md:h-[calc(100dvh-1.5rem)]`}
        >
          <ChromeField className="absolute inset-0" />
          <div className={styles.heroShade} />
          <div className={styles.grain} />

          <div className="relative z-10 flex h-full flex-col p-4 md:p-6">
            {/* Top bar */}
            <nav className="grid grid-cols-[1fr_auto] items-start gap-6 md:grid-cols-[auto_1fr_1fr_auto] md:gap-8 lg:grid-cols-[1.3fr_1fr_0.8fr_0.8fr_auto]">
              <AppLink
                href="/"
                aria-label="Jack The Jelli, home"
                className="block h-10 w-fit shrink-0 md:h-12 [&_img]:h-full [&_img]:w-auto [&_img]:max-w-none [&_img]:[filter:invert(1)_drop-shadow(0_1px_6px_rgba(0,0,0,0.55))]"
              >
                {/* logo.svg is a fixed #000000 fill; invert it to white for the
                    black hero. Alt is empty because the link carries the name. */}
                <Logo alt="" priority />
              </AppLink>

              {NAV.map((col) => (
                <div
                  key={col.label}
                  className={`${styles.navCol} ${styles.label} hidden md:block ${col.label === "Bangladesh" ? "md:hidden lg:block" : ""}`}
                >
                  <p>{col.label}</p>
                  {col.lines?.map((line) => (
                    <p key={line} className="text-white/70">
                      {line}
                    </p>
                  ))}
                  {col.links?.map((link) => (
                    <AppLink
                      key={link.href}
                      href={link.href}
                      className={`${styles.navLink} text-white/70`}
                    >
                      {link.text}
                    </AppLink>
                  ))}
                </div>
              ))}

              <div className="flex items-center gap-4 md:gap-5">
                {/* The storefront's own account and cart controls, so the
                    homepage keeps them without the storefront nav bar. Same
                    Suspense boundaries as NavBar, for the same reason: both
                    read browser/session state and can't be prerendered. */}
                <UserMenu variant="home" />
                <Suspense fallback={<div className="size-6" aria-hidden />}>
                  <CartButton />
                </Suspense>
                <MobileMenu />
                <AppLink
                  href="/collection"
                  className={`${styles.ctaBox} ${styles.label} hidden h-14 w-48 md:inline-flex`}
                >
                  Shop the drop
                  <ArrowUpRight
                    className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
                    strokeWidth={2}
                  />
                </AppLink>
              </div>
            </nav>

            {/* Bottom: headline + showreel */}
            <div className="mt-auto flex items-end justify-between gap-6">
              <div>
                <h1
                  className={`${styles.display} ${styles.glitch} text-[clamp(2.4rem,12.5vw,3.4rem)] md:text-[clamp(2.6rem,5.6vw,6.5rem)] lg:text-[clamp(3rem,6vw,6.5rem)]`}
                  data-text="They’re jelly of the gear"
                >
                  <span className={styles.mask}>
                    <span style={{ "--d": "150ms" } as React.CSSProperties}>
                      They’re jelly
                    </span>
                  </span>
                  <span className={styles.mask}>
                    <span style={{ "--d": "280ms" } as React.CSSProperties}>
                      of the gear
                    </span>
                  </span>
                </h1>
                <p
                  className={`${styles.fadeIn} mt-4 max-w-sm text-[14px] leading-relaxed text-white/70 md:text-[15px]`}
                  style={{ "--d": "900ms" } as React.CSSProperties}
                >
                  Handmade wallets that start conversations. Cash on delivery,
                  anywhere in Bangladesh.
                </p>
              </div>

              <div
                className={`${styles.fadeIn} hidden shrink-0 md:block`}
                style={{ "--d": "1100ms" } as React.CSSProperties}
              >
                <ShowreelCard />
              </div>
            </div>
          </div>
        </header>
      </div>

      {/* ============================================================= TICKER */}
      <div className={`${styles.marquee} my-10 py-5 md:my-16 md:py-7`}>
        {[0, 1].map((copy) => (
          <div
            key={copy}
            aria-hidden={copy === 1}
            className={styles.marqueeTrack}
          >
            {TICKER.map((word, i) => (
              <span
                key={word}
                className={`${styles.display} flex items-center px-5 text-[clamp(2rem,5vw,4.5rem)] md:px-8`}
              >
                <span className={i % 2 ? styles.outlineText : styles.iridText}>
                  {word}
                </span>
                <span className="ml-10 text-[0.4em] text-white/40 md:ml-16">
                  ✦
                </span>
              </span>
            ))}
          </div>
        ))}
      </div>

      {/* =============================================================== DROP */}
      <section className="px-2 md:px-3">
        <div className="mb-6 flex items-end justify-between gap-6 px-2 md:mb-8 md:px-3">
          <div>
            <p className={`${styles.label} text-white/50`}>
              (01) — In stock now
            </p>
            <h2
              className={`${styles.display} mt-2 text-[clamp(2.6rem,7vw,6rem)]`}
            >
              The drop
            </h2>
          </div>
          <AppLink
            href="/collection"
            className={`${styles.label} ${styles.navLink} flex items-center gap-1 border-b border-white pb-1`}
          >
            View all <ArrowUpRight className="h-3 w-3" />
          </AppLink>
        </div>
        <Suspense fallback={<HomeDropSkeleton />}>
          <HomeDrop />
        </Suspense>
      </section>

      {/* ========================================================= SIGNATURES */}
      <section className="mt-24 px-2 md:mt-36 md:px-3">
        <div className="mb-6 px-2 md:mb-8 md:px-3">
          <p className={`${styles.label} text-white/50`}>(02) — Signatures</p>
        </div>
        <div className="grid gap-2 md:grid-cols-2 md:gap-3">
          {[
            {
              href: "/collection?category=flame-wallet",
              img: flameImage,
              title: "Flame",
              sub: "Hand-embossed flame motif",
              alt: "A black and brown croc-embossed Flame wallet held at a back jeans pocket, clipped to a chain",
            },
            {
              href: "/collection",
              img: regularImage,
              title: "Regular",
              sub: "Clean bifold, daily carry",
              alt: "A black Regular bifold wallet with an embossed logo, floating over a curved white surface",
            },
          ].map((p) => (
            <AppLink
              key={p.title}
              href={p.href}
              className={`${styles.panel} aspect-[4/5] md:aspect-[4/4.6]`}
            >
              <Image
                src={p.img}
                alt={p.alt}
                fill
                placeholder="blur"
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
              <span className={styles.panelSheen} />
              <span className={styles.panelShade} />
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 md:p-6">
                <span>
                  <span className={`${styles.label} block text-white/70`}>
                    / {p.sub}
                  </span>
                  <span
                    className={`${styles.display} mt-2 block text-[clamp(3rem,8vw,7.5rem)]`}
                  >
                    {p.title}
                  </span>
                </span>
                <ArrowUpRight className="mb-2 h-7 w-7" strokeWidth={1.5} />
              </span>
            </AppLink>
          ))}
        </div>
      </section>

      {/* ========================================================= MANIFESTO */}
      <section className="mx-auto mt-28 max-w-[1500px] px-4 md:mt-40 md:px-6">
        <p className={`${styles.label} text-white/50`}>(03) — Why it hits</p>
        <p className="mt-6 max-w-[22ch] text-[clamp(1.9rem,4.6vw,4.2rem)] leading-[1.02] font-semibold tracking-[-0.035em]">
          Pull it out at the table and watch it go{" "}
          <span className={styles.iridText}>quietly jelly</span>. Built for
          daily carry, cut to be looked at twice.
        </p>

        <div className="mt-16 grid gap-8 border-t border-white/15 pt-8 md:mt-24 md:grid-cols-3">
          {[
            [
              "Handmade",
              "Every piece is cut and finished by hand in Bangladesh.",
            ],
            [
              "Cash on delivery",
              "Pay when it reaches your door, anywhere in the country.",
            ],
            [
              "Built to carry",
              "Durable faux leather with clean-finished edges.",
            ],
          ].map(([title, body], i) => (
            <div key={title}>
              <p className={`${styles.label} text-white/45`}>
                {String(i + 1).padStart(2, "0")}
              </p>
              <p
                className={`${styles.display} mt-3 text-[28px] md:text-[34px]`}
              >
                {title}
              </p>
              <p className="mt-3 max-w-xs text-[14px] leading-relaxed text-white/60">
                {body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================ FINALE */}
      <div className="mt-28 p-2 md:mt-40 md:p-3">
        <section
          className={`${styles.heroFrame} flex min-h-[70svh] flex-col items-center justify-center px-4 py-20 text-center`}
        >
          <ChromeField seed={0.37} className="absolute inset-0" />
          <div className={styles.heroShade} />
          <div className={styles.grain} />
          <div className="relative z-10 flex flex-col items-center">
            <p className={styles.label}>
              / Handmade in Bangladesh / Cash on delivery
            </p>
            <h2
              className={`${styles.display} mt-5 text-[clamp(3rem,10vw,10rem)]`}
            >
              Carry
              <br />
              something loud
            </h2>
            <AppLink
              href="/collection"
              className={`${styles.ctaBox} ${styles.label} mt-10 h-14 w-56`}
            >
              Explore the collection
              <ArrowUpRight
                className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
                strokeWidth={2}
              />
            </AppLink>
          </div>
        </section>
      </div>

      {/* ============================================================ FOOTER */}
      <footer className="px-4 pt-16 pb-8 md:px-6">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <p
            className={`${styles.display} text-[clamp(2.4rem,6vw,5rem)] text-white/90`}
          >
            Jack
            <br />
            The Jelli
          </p>
          {[
            [
              "Shop",
              [
                ["/collection", "Collection"],
                ["/track", "Track order"],
                ["/my-orders", "My orders"],
              ],
            ],
            [
              "Help",
              [
                ["/contact", "Contact"],
                ["/shipping", "Shipping"],
                ["/returns", "Returns"],
              ],
            ],
            [
              "Legal",
              [
                ["/privacy", "Privacy"],
                ["/terms", "Terms"],
              ],
            ],
          ].map(([title, links]) => (
            <div
              key={title as string}
              className={`${styles.navCol} ${styles.label}`}
            >
              <p>{title as string}</p>
              {(links as string[][]).map(([href, text]) => (
                <AppLink
                  key={href}
                  href={href}
                  className={`${styles.navLink} text-white/60`}
                >
                  {text}
                </AppLink>
              ))}
            </div>
          ))}
        </div>
        <div
          className={`${styles.label} mt-16 flex justify-between border-t border-white/15 pt-5 text-white/40`}
        >
          <span>© {"2026"} Jack The Jelli</span>
          <span>They&rsquo;re jelly of the gear</span>
        </div>
      </footer>
    </div>
  );
}
