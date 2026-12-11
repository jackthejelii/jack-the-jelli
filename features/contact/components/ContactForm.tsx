"use client";

import { useActionState, useEffect, useRef } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { submitContactMessage } from "@/features/contact/lib/contact-actions";
import { emptyContactState } from "@/features/contact/lib/contact-state";

/**
 * Square dark fields, styled here rather than through the checkout form's
 * shared classes so the contact page doesn't move when checkout does.
 *
 * shadcn's own invalid state draws `ring-3`; `aria-invalid:ring-0` drops it
 * and lets the red border alone carry the error.
 */
const labelClassName =
  "text-foreground/70 text-[11px] font-semibold tracking-[0.08em] uppercase";

const inputClassName =
  "border-border focus-visible:border-foreground aria-invalid:border-destructive h-12 rounded-none border bg-white/[0.03] px-4 text-[15px] shadow-none transition-colors placeholder:text-white/30 focus-visible:ring-0 aria-invalid:ring-0";

const textareaClassName =
  "border-border focus-visible:border-foreground aria-invalid:border-destructive min-h-36 resize-none rounded-none border bg-white/[0.03] px-4 py-3 text-[15px] shadow-none transition-colors focus-visible:ring-0 aria-invalid:ring-0";

export default function ContactForm() {
  const [state, formAction, pending] = useActionState(
    submitContactMessage,
    emptyContactState,
  );

  /**
   * When the form became usable, read server-side to reject submissions that
   * arrive faster than a person could type.
   *
   * Written straight to the DOM node rather than held in state: it is a value
   * for the server, never something this component renders from, so putting it
   * in state would buy a second render and nothing else. Writing it after
   * mount also keeps the server and client markup identical.
   *
   * The `0` it ships with fails the server's check open, which is the right
   * way round. A hidden field that never got updated must not be the reason a
   * real message is dropped.
   */
  const startedAtRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (startedAtRef.current) startedAtRef.current.value = String(Date.now());
  }, []);

  if (state.ok) {
    return (
      <div className="chrome-panel flex min-h-80 flex-col justify-end p-6 md:p-10">
        <p className="chrome-label text-muted-foreground">/ Received</p>
        <h2 className="chrome-display chrome-irid-text mt-3 w-fit text-[clamp(2.4rem,5vw,4rem)]">
          Message sent
        </h2>
        <p
          role="status"
          className="font-plain mt-4 max-w-sm text-[15px] leading-relaxed text-white/75"
        >
          {state.message}
        </p>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      aria-label="Send us a message"
      className="chrome-panel relative p-6 md:p-10"
    >
      {/* No heading of its own. The form sits directly under the page title,
          which already says what it is; an "Or write to us" here was left over
          from when this block came last, and now only repeats the standfirst
          two lines above it. The aria-label carries the name for anyone who
          reaches the form out of that context. */}

      {/* Honeypot. Positioned off-screen rather than display:none, which some
          bots know to skip, and hidden from assistive tech and the tab order
          so nobody can fill it by accident. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 -left-[9999px] h-px w-px overflow-hidden"
      >
        <label htmlFor="website">Website</label>
        <input
          id="website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <input
        type="hidden"
        name="startedAt"
        ref={startedAtRef}
        defaultValue="0"
      />

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-6 md:flex-row">
          <Field className="flex-1" data-invalid={Boolean(state.errors?.name)}>
            <FieldLabel htmlFor="name" className={labelClassName}>
              Your Name
            </FieldLabel>
            <Input
              id="name"
              name="name"
              defaultValue={state.values?.name}
              autoComplete="name"
              aria-invalid={Boolean(state.errors?.name)}
              className={inputClassName}
            />
            <FieldError>{state.errors?.name}</FieldError>
          </Field>

          <Field className="flex-1" data-invalid={Boolean(state.errors?.email)}>
            <FieldLabel htmlFor="email" className={labelClassName}>
              Email
            </FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              defaultValue={state.values?.email}
              aria-invalid={Boolean(state.errors?.email)}
              className={inputClassName}
            />
            <FieldError>{state.errors?.email}</FieldError>
          </Field>
        </div>

        <Field data-invalid={Boolean(state.errors?.phone)}>
          <FieldLabel htmlFor="phone" className={labelClassName}>
            Phone (optional)
          </FieldLabel>
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
            defaultValue={state.values?.phone}
            aria-invalid={Boolean(state.errors?.phone)}
            className={inputClassName}
          />
          <p className="text-muted-foreground mt-1 text-[12px]">
            Only if you would rather we called you back.
          </p>
          <FieldError>{state.errors?.phone}</FieldError>
        </Field>

        <Field data-invalid={Boolean(state.errors?.message)}>
          <FieldLabel htmlFor="message" className={labelClassName}>
            Message
          </FieldLabel>
          <Textarea
            id="message"
            name="message"
            rows={4}
            defaultValue={state.values?.message}
            aria-invalid={Boolean(state.errors?.message)}
            className={textareaClassName}
          />
          <FieldError>{state.errors?.message}</FieldError>
        </Field>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="chrome-cta focus-visible:outline-foreground mt-10 h-14 w-full cursor-pointer px-8 text-[11px] font-semibold tracking-[0.08em] uppercase focus-visible:outline-2 focus-visible:outline-offset-4 sm:w-56"
      >
        {pending && (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        )}
        Send Message
        <ArrowUpRight
          className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>

      {state.message && (
        <p
          role="alert"
          aria-live="polite"
          className="text-destructive mt-6 text-[14px]"
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
