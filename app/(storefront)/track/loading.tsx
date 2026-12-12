import TrackHero, {
  TrackStandfirst,
} from "@/features/orders/components/TrackHero";

/**
 * The hero and standfirst are static copy, so they are rendered for real
 * rather than greyed out — skeletoning text we already have would be a
 * downgrade, and it guarantees this block doesn't move when the form arrives.
 * Only TrackOrderForm, which waits on `searchParams`, is stood in for.
 */
export default function TrackOrderLoading() {
  return (
    <div className="mx-auto max-w-6xl px-2 pt-28 pb-32 md:px-3 md:pt-32">
      <TrackHero />
      <div className="px-1 md:px-3">
        <TrackStandfirst />
        <div className="chrome-panel mt-10 p-5 md:p-8">
          <div className="grid gap-5 md:grid-cols-[1fr_1fr_auto] md:items-end">
            {[0, 1].map((index) => (
              <div key={index}>
                <div className="chrome-skeleton h-[15px] w-28" />
                <div className="chrome-skeleton mt-3 h-12 w-full" />
              </div>
            ))}
            <div className="chrome-skeleton h-12 w-full md:w-48" />
          </div>
        </div>
      </div>
    </div>
  );
}
