import Link from "next/link";
import Logo from "@/components/layout/Logo";
import ChromeField from "@/features/homepage/components/ChromeField";
import styles from "@/features/auth/auth.module.css";

/**
 * Minimal chrome for register/login — just the mark and a way back to the
 * shop, not the full storefront NavBar (cart, search, category nav aren't
 * relevant mid-auth-flow). Mirrors how /admin opts out of (storefront)'s
 * layout via route group rather than a pathname check.
 *
 * Desktop (`lg`+): a two-part screen. The liquid-chrome band on the left
 * carries the logo, large and centred, with the tagline at its foot; the form
 * sits on the right.
 *
 * Below `lg` the same band becomes a fixed full-screen backdrop (one
 * ChromeField either way, never two WebGL contexts). Its text is hidden, the
 * logo moves to the top centre of the form column, and the form sits on a
 * dark glass panel so the fields stay readable over the chrome.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Turns on the chrome theme (tokens + portals) — see app/globals.css. */}
      <div className="theme-chrome contents" />
      <div className="bg-background text-foreground flex-1 lg:grid lg:h-dvh lg:grid-cols-[1.15fr_1fr] lg:gap-3 lg:p-3">
        <aside className="chrome-frame max-lg:fixed max-lg:inset-0 max-lg:rounded-none max-lg:border-0 lg:flex lg:flex-col">
          <ChromeField seed={0.61} className="absolute inset-0" />
          <div className={styles.shade} />
          <div className="chrome-grain" />

          <div className="relative z-10 hidden h-full flex-col p-6 lg:flex xl:p-8">
            <div className="flex justify-end">
              <div className="chrome-label chrome-rule w-44 text-white/75">
                <p className="text-foreground">Account</p>
                <p>Your orders and details, in one place.</p>
              </div>
            </div>

            {/* The logo, centred in the band so it is the first thing seen. */}
            <div className="flex flex-1 items-center justify-center py-8">
              <Link
                href="/"
                aria-label="Jack The Jelli, home"
                className="focus-visible:outline-ring block h-28 w-fit transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-8 xl:h-36 2xl:h-44 [&_img]:h-full [&_img]:w-auto [&_img]:max-w-none [&_img]:[filter:invert(1)_drop-shadow(0_2px_14px_rgba(0,0,0,0.6))]"
              >
                <Logo alt="" priority />
              </Link>
            </div>

            <div>
              <p className="chrome-display text-[clamp(2.5rem,4.2vw,8rem)]">
                They’re <span className="chrome-irid-text">jelly</span>
                <br />
                of the gear
              </p>
              <p className="chrome-label chrome-rule mt-8 w-fit min-w-40 text-white/80">
                Handmade in Bangladesh / Cash on delivery
              </p>
            </div>
          </div>
        </aside>

        <div className="relative z-10 flex min-h-dvh flex-col lg:min-h-0 lg:overflow-y-auto">
          {/* Phones: logo top-centre, back link pinned to the right.
              Desktop: the logo lives in the band, so only the link shows. */}
          <div className="relative flex items-center justify-center px-5 pt-6 sm:px-8 lg:justify-end lg:pt-4">
            <Link
              href="/"
              aria-label="Jack The Jelli, home"
              className="focus-visible:outline-ring block h-16 w-fit focus-visible:outline-2 focus-visible:outline-offset-4 sm:h-20 lg:hidden [&_img]:h-full [&_img]:w-auto [&_img]:max-w-none [&_img]:[filter:invert(1)_drop-shadow(0_1px_8px_rgba(0,0,0,0.6))]"
            >
              <Logo alt="" priority />
            </Link>
            <Link
              href="/"
              className="chrome-label focus-visible:outline-ring absolute top-4 right-5 shrink-0 whitespace-nowrap text-white/70 underline decoration-white/30 underline-offset-[5px] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 sm:right-8 lg:static"
            >
              Back to shop
            </Link>
          </div>

          <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8 lg:py-16">
            {/* Below lg the form floats over the chrome backdrop on a dark
                glass panel; on desktop the panel styles fall away. */}
            <div className="flex w-full max-w-md justify-center max-lg:rounded-[10px] max-lg:border max-lg:border-white/15 max-lg:bg-black/45 max-lg:p-6 max-lg:backdrop-blur-[6px] sm:max-lg:max-w-lg sm:max-lg:p-10">
              {children}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
