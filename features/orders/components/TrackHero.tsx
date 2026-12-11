import ChromeField from "@/features/homepage/components/ChromeField";
import styles from "@/features/orders/components/orders.module.css";

/**
 * The short liquid-chrome band at the top of /track. Static copy only, so
 * track/loading.tsx renders it for real and nothing moves when the form lands.
 */
export default function TrackHero() {
  return (
    <header className="chrome-frame flex h-[min(46svh,380px)] min-h-[260px] flex-col justify-end">
      <ChromeField className="absolute inset-0" seed={0.61} />
      <div className={styles.shade} />
      <div className="chrome-grain" />

      <div className="relative z-10 p-5 md:p-8">
        <p className="chrome-label text-white/70">(01) — Order status</p>
        <h1 className="chrome-display mt-3 text-[clamp(2.8rem,8.5vw,7rem)]">
          Track your
          <br />
          order
        </h1>
      </div>
    </header>
  );
}

/** The line under the band, shared with the loading state for the same reason. */
export function TrackStandfirst() {
  return (
    <p className="mt-6 max-w-md px-1 text-[15px] leading-relaxed text-white/65">
      Enter your order number and the phone number you gave to see where your
      piece is.
    </p>
  );
}
