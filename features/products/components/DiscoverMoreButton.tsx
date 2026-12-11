import { ArrowDownRight, Loader2 } from "lucide-react";

interface DiscoverMoreButtonProps {
  onClick: () => void;
  isPending: boolean;
  hasMore: boolean;
  addedCount: number;
}

export default function DiscoverMoreButton({
  onClick,
  isPending,
  hasMore,
  addedCount,
}: DiscoverMoreButtonProps) {
  if (!hasMore) return null;

  return (
    <div className="mt-14 flex flex-col items-center gap-3 md:mt-20">
      <button
        type="button"
        onClick={onClick}
        disabled={isPending}
        aria-label={isPending ? "Loading more pieces" : "Discover more pieces"}
        className="chrome-cta chrome-label focus-visible:outline-ring h-14 w-56 focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px"
      >
        {isPending && (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        )}
        {isPending ? "Loading" : "Discover more"}
        <ArrowDownRight
          className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
      <p role="status" aria-live="polite" className="sr-only">
        {isPending
          ? "Loading more pieces…"
          : addedCount > 0
            ? `${addedCount} more piece${addedCount === 1 ? "" : "s"} added.`
            : ""}
      </p>
    </div>
  );
}
