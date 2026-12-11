import { ArrowUpRight } from "lucide-react";

/*
 * Chrome-theme styling shared by the auth forms. Lives here rather than in
 * features/auth/lib/auth-form.ts because that file is also imported by
 * features/account, which is styled separately.
 */

/** Plain (Inter) tracked uppercase — form copy stays in the plain face. */
const plainLabel =
  "font-plain text-[11px] font-semibold tracking-[0.12em] uppercase";

export const authLabelClassName = `${plainLabel} text-white/70`;

export const authInputClassName =
  "font-plain h-12 rounded-none border border-border bg-[#0c0c0c] px-4 text-base text-foreground transition-colors placeholder:text-white/35 hover:border-white/30 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring/60 md:text-base";

/** Solid white CTA box; inverts on hover (chrome-cta in app/globals.css). */
export const authCtaClassName = `chrome-cta h-14 w-full ${plainLabel} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`;

/** Inline text link inside must-read copy. */
export const authLinkClassName =
  "text-foreground underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Body copy under a heading: plain face, readable on black. */
export const authBodyClassName =
  "font-plain text-sm leading-relaxed text-white/65";

export const authAlertClassName =
  "border-destructive/50 bg-destructive/10 text-destructive font-plain border px-4 py-3 text-sm";

export function CtaArrow() {
  return (
    <ArrowUpRight
      aria-hidden
      className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
      strokeWidth={2}
    />
  );
}

interface AuthHeaderProps {
  /** Two-digit step shown in the eyebrow, e.g. "01". */
  index: string;
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}

/** Numbered eyebrow under a short white rule, then the display heading. */
export function AuthHeader({
  index,
  eyebrow,
  title,
  children,
}: AuthHeaderProps) {
  // The display face is wide (~1em a glyph) and can't break mid-word, so
  // the size is capped by the longest word against the column's own width.
  // A short title ("Log in") is also capped by its full length, so it stays
  // on one line in the narrow phone panel instead of stacking a word a line.
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length));
  const span = title.length <= 8 ? title.length : longest;
  const fit = `min(4.75rem, ${(100 / (span * 1.08)).toFixed(2)}cqi)`;

  return (
    <header className="@container flex flex-col gap-5">
      <p className="chrome-label chrome-rule w-fit min-w-24 text-white/70">
        ({index}) — {eyebrow}
      </p>
      <h1 className="chrome-display" style={{ fontSize: fit }}>
        {title}
      </h1>
      {children}
    </header>
  );
}

/** Hairline "Or" divider between the email form and Google. */
export function AuthDivider() {
  return (
    <div className="flex items-center gap-4" aria-hidden>
      <div className="bg-border h-px flex-1" />
      <span className="chrome-label text-white/55">Or</span>
      <div className="bg-border h-px flex-1" />
    </div>
  );
}

/** Secondary navigation row: a hairline rule with a label and a link. */
export function AuthFooterRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-border flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-5 text-white/60">
      {children}
    </div>
  );
}

/** Link styled as a tracked label with an underline, for AuthFooterRow. */
export const authLabelLinkClassName = `${plainLabel} text-foreground inline-flex items-center gap-1 underline decoration-white/40 underline-offset-[5px] transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`;

export const authMutedLabelClassName = `${plainLabel} text-white/55`;
