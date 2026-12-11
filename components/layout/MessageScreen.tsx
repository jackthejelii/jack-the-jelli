import Link from "next/link";

import Logo from "@/components/layout/Logo";
import ChromeField from "@/features/homepage/components/ChromeField";
import { cn } from "@/lib/utils";

/**
 * The single screen behind every `not-found.tsx` and `error.tsx` in the app.
 *
 * It carries no `"use client"` directive on purpose: it holds no state and
 * touches no server-only API, so the Server Component boundaries (`not-found`)
 * and the Client Component ones (`error`) can both import it without Next
 * shipping two copies of the markup. (ChromeField is a client component; a
 * server-or-client module may render one either way.)
 *
 * Three looks:
 * - `editorial` (default): a plain centred column, coloured from theme tokens
 *   only, so it reads dark inside the chrome storefront and light anywhere
 *   without the `theme-chrome` marker (the maintenance notice).
 * - `chrome`: the storefront 404 and error screens — a full-bleed liquid
 *   chrome band with a glitching display word. It renders the `theme-chrome`
 *   marker itself, so the root boundaries (which sit outside every route
 *   group layout) go dark too.
 * - `admin`: the dashboard's voice. /admin has no chrome marker and stays light.
 */

/**
 * The bordered uppercase control, shared by links and buttons so the class
 * string exists once. Token-coloured, so it follows whichever theme it sits
 * in — admin keeps using it as is.
 */
export const messageScreenActionClass =
  "border-foreground text-foreground hover:bg-foreground hover:text-background focus-visible:outline-foreground inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-none border bg-transparent px-10 py-4 text-[12px] font-semibold tracking-widest uppercase transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-4";

/**
 * The `chrome` variant's primary control: the solid white box CTA. Pair with
 * `<ArrowUpRight className="absolute top-1.5 right-1.5 h-3.5 w-3.5" />` on links.
 */
export const messageScreenCtaClass =
  "chrome-cta chrome-label focus-visible:outline-foreground h-14 min-w-52 cursor-pointer px-8 focus-visible:outline-2 focus-visible:outline-offset-4";

/** The `chrome` variant's secondary control: an outlined box over the chrome. */
export const messageScreenOutlineClass =
  "chrome-label focus-visible:outline-foreground inline-flex h-14 min-w-44 cursor-pointer items-center justify-center gap-2 border border-white/60 bg-black/20 px-8 text-white backdrop-blur-sm transition-colors duration-(--motion-quick) hover:border-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4";

interface MessageScreenProps {
  /** Small uppercase label above the title — "404", "Error". */
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  /** One or more controls using one of the exported action classes. */
  actions?: React.ReactNode;
  /**
   * `admin` swaps to the sidebar's `font-heading tracking-widest` voice used
   * across `app/admin/**`; `chrome` is the storefront's full-bleed band.
   */
  variant?: "editorial" | "admin" | "chrome";
  /**
   * `chrome` only: the oversized glitching word behind the title ("404",
   * "Something broke"). Decorative — the `<h1>` stays `title`.
   */
  display?: string;
  /**
   * Adds the brand mark and fills the viewport. For the root boundaries,
   * which render inside `app/layout.tsx` with no nav or footer.
   */
  standalone?: boolean;
  /**
   * Announce the screen when it replaces content client-side. Error boundaries
   * only — a 404 is page content, not an interruption.
   */
  live?: "alert";
  className?: string;
}

export default function MessageScreen(props: MessageScreenProps) {
  if (props.variant === "chrome") return <ChromeMessageScreen {...props} />;

  const {
    eyebrow,
    title,
    description,
    actions,
    variant = "editorial",
    standalone = false,
    live,
    className,
  } = props;
  const isAdmin = variant === "admin";

  const content = (
    <div
      role={live}
      className={cn(
        "text-center",
        standalone
          ? "mx-auto max-w-xl"
          : isAdmin
            ? // The admin layout already supplies its own page padding.
              "mx-auto max-w-2xl py-24"
            : "mx-auto max-w-360 px-5 py-40 md:px-16",
        className,
      )}
    >
      {eyebrow ? (
        <p
          className={
            isAdmin
              ? "text-on-surface-variant text-[12px] font-semibold tracking-widest uppercase"
              : "chrome-label text-muted-foreground"
          }
        >
          {eyebrow}
        </p>
      ) : null}

      <h1
        className={cn(
          "text-foreground",
          eyebrow && "mt-4",
          isAdmin
            ? "font-heading text-3xl tracking-widest"
            : "chrome-display text-[clamp(2.4rem,6vw,4.5rem)]",
        )}
      >
        {title}
      </h1>

      {description ? (
        <p className="font-plain text-on-surface-variant mx-auto mt-5 max-w-xl text-[16px] leading-[1.6]">
          {description}
        </p>
      ) : null}

      {actions ? (
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          {actions}
        </div>
      ) : null}
    </div>
  );

  if (!standalone) return content;

  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-12 px-6 py-24">
      {/* `alt=""` because the link is already labelled below. */}
      <Link href="/" className="flex flex-col items-center">
        <div className="h-10 w-auto">
          <Logo alt="" />
        </div>
        <span className="sr-only">Jack The Jelli: return home</span>
      </Link>
      {content}
    </div>
  );
}

function ChromeMessageScreen({
  eyebrow,
  title,
  description,
  actions,
  display,
  standalone = false,
  live,
  className,
}: MessageScreenProps) {
  return (
    <div
      className={cn(
        // In the storefront the fixed h-24 nav sits over the top of the page.
        standalone ? "p-2 md:p-3" : "px-2 pt-26 pb-2 md:px-3 md:pt-27",
        "w-full flex-1",
        className,
      )}
    >
      {/* Turns the chrome tokens on. Redundant inside the storefront layout,
          load-bearing for the root boundaries, which have no route-group
          layout around them. */}
      <div className="theme-chrome contents" />

      <section
        role={live}
        className={cn(
          "chrome-frame bg-background text-foreground flex flex-col",
          standalone
            ? "min-h-[calc(100dvh-1rem)] md:min-h-[calc(100dvh-1.5rem)]"
            : "min-h-[calc(100svh-7rem)]",
        )}
      >
        <ChromeField seed={0.61} className="absolute inset-0" />
        <div className="chrome-shade" />
        {/* A flat scrim on top of the hero shade: the copy sits mid-frame
            here, where the chrome is at its brightest. */}
        <div className="pointer-events-none absolute inset-0 z-1 bg-black/35" />
        <div className="chrome-grain" />

        {standalone ? (
          <Link
            href="/"
            className="relative z-10 m-4 block h-10 w-fit md:m-6 md:h-12 [&_img]:h-full [&_img]:w-auto [&_img]:max-w-none"
          >
            {/* `alt=""` because the link is labelled below. */}
            <Logo alt="" />
            <span className="sr-only">Jack The Jelli: return home</span>
          </Link>
        ) : null}

        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-16 text-center md:py-24">
          {eyebrow ? (
            <p className="chrome-label text-white/80">/ {eyebrow}</p>
          ) : null}

          {display ? (
            <p
              aria-hidden="true"
              data-text={display}
              className="chrome-display chrome-glitch mt-5 max-w-[12ch] text-[clamp(4.5rem,19vw,17rem)]"
            >
              {display}
            </p>
          ) : null}

          <h1
            className={cn(
              "chrome-display",
              display
                ? "mt-6 text-[clamp(1.3rem,2.6vw,2rem)] leading-[0.95]"
                : "mt-5 text-[clamp(2.8rem,8vw,7rem)]",
            )}
          >
            {title}
          </h1>

          {description ? (
            <p className="font-plain mt-4 max-w-md text-[15px] leading-relaxed text-white/75">
              {description}
            </p>
          ) : null}

          {actions ? (
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              {actions}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
