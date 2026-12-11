"use client";

import { useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import AppLink from "@/components/layout/AppLink";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import styles from "@/features/homepage/mobile-menu.module.css";

/**
 * Navigation for the homepage hero below `md`, where the desktop link columns
 * are hidden. A full-screen sheet on Radix Dialog, so focus trap, Esc, scroll
 * lock and aria come with it. Links mirror the hero nav columns in Homepage.tsx.
 */

const MAIN = [
  { href: "/collection", text: "Collection" },
  { href: "/collection?category=flame-wallet", text: "Flame" },
  { href: "/track", text: "Track order" },
];

const INFO = [
  { href: "/contact", text: "Contact" },
  { href: "/shipping", text: "Shipping" },
  { href: "/returns", text: "Returns" },
];

const idx = (i: number) => ({ "--i": i }) as React.CSSProperties;

export default function MobileMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Open menu"
          className={`${styles.trigger}`}
        >
          <span className="flex flex-col items-end gap-[7px]" aria-hidden>
            <span className="block h-[2px] w-6 bg-white" />
            <span className="block h-[2px] w-4 bg-white" />
          </span>
        </button>
      </SheetTrigger>

      <SheetContent
        side="top"
        showCloseButton={false}
        className={`${styles.panel} h-dvh! max-h-none gap-0 border-0 p-4 text-white shadow-none data-[side=top]:h-dvh`}
      >
        <div className={styles.wash} />
        <div className={styles.grain} />

        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Site navigation</SheetDescription>

        <div className="flex items-center justify-between">
          <p className={`${styles.label} text-white/60`}>/ Menu</p>
          <SheetClose asChild>
            <button
              type="button"
              aria-label="Close menu"
              className={`${styles.close} -mr-3`}
            >
              <X className="size-6" strokeWidth={1.5} />
            </button>
          </SheetClose>
        </div>

        <nav
          aria-label="Main"
          className="mt-6 flex flex-1 flex-col overflow-y-auto"
        >
          <div className={styles.rule}>
            <p className={`${styles.label} mb-2 text-white/60`}>Shop</p>
            {MAIN.map((l, i) => (
              <AppLink
                key={l.href}
                href={l.href}
                onClick={close}
                style={idx(i)}
                className={`${styles.bigLink} ${styles.item}`}
              >
                <span
                  className={`${styles.display} ${i === 0 ? styles.iridText : ""} text-[clamp(2rem,10.5vw,3.4rem)]`}
                >
                  {l.text}
                </span>
                <ArrowUpRight className="size-5 text-white/60" />
              </AppLink>
            ))}
          </div>

          <div className={`${styles.rule} mt-8`}>
            <p className={`${styles.label} mb-1 text-white/60`}>Info</p>
            <div className="grid grid-cols-3 gap-x-4">
              {INFO.map((l, i) => (
                <AppLink
                  key={l.href}
                  href={l.href}
                  onClick={close}
                  style={idx(i + 4)}
                  className={`${styles.smallLink} ${styles.label} ${styles.item} text-white/80`}
                >
                  {l.text}
                </AppLink>
              ))}
            </div>
          </div>

          <div className="mt-auto pt-8">
            <AppLink
              href="/collection"
              onClick={close}
              style={idx(7)}
              className={`${styles.cta} ${styles.label} ${styles.item}`}
            >
              Shop the drop
              <ArrowUpRight
                className="absolute top-1.5 right-1.5 size-3.5"
                strokeWidth={2}
              />
            </AppLink>
            <div className={`${styles.label} mt-5 space-y-0.5 text-white/60`}>
              <p>Handmade in Bangladesh</p>
              <p>Cash on delivery, nationwide</p>
            </div>
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
