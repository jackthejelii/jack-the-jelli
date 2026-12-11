// Chrome-theme styling for the checkout form (and its loading screen).
//
// Supersedes the underline treatment in features/checkout/lib/checkout-form.ts
// for the storefront's dark look: square, boxed fields on near-black with a
// visible hairline border and the cyan focus ring. Everything stays in the
// plain face (Inter) — the client wants forms and money readable, not styled.

export const fieldLabelClassName =
  "font-plain text-on-surface-variant text-[11px] font-semibold tracking-[0.08em] uppercase";

const boxedField =
  "font-plain bg-card text-foreground border-input h-12 w-full rounded-none border px-3.5 text-[16px] shadow-none transition-[border-color,box-shadow] placeholder:text-white/35 hover:border-white/35 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-destructive/25 md:text-[15px]";

export const inputClassName = boxedField;

export const selectClassName = `${boxedField} data-[size=default]:h-12 data-placeholder:text-white/35 [&_svg]:text-white/55`;

export const textareaClassName =
  "font-plain bg-card text-foreground border-input min-h-24 w-full rounded-none border px-3.5 py-3 text-[16px] shadow-none transition-[border-color,box-shadow] placeholder:text-white/35 hover:border-white/35 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive md:text-[15px]";

/** Help text under a field. */
export const fieldHintClassName =
  "font-plain text-on-surface-variant mt-1 text-[12px] leading-relaxed";
