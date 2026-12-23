import { ArrowDownRight } from "lucide-react";

interface DiscoverMoreButtonProps {
  onClick: () => void;
  hasMore: boolean;
  addedCount: number;
}

export default function DiscoverMoreButton({
  onClick,
  hasMore,
  addedCount,
}: DiscoverMoreButtonProps) {
  if (!hasMore) return null;

  return (
    <div className="mt-14 flex flex-col items-center gap-3 md:mt-20">
      <button
        type="button"
        onClick={onClick}
        aria-label="Discover more pieces"
        className="chrome-cta chrome-label focus-visible:outline-ring h-14 w-56 focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px"
      >
        Discover more
        <ArrowDownRight
          className="absolute top-1.5 right-1.5 h-3.5 w-3.5"
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
      <p role="status" aria-live="polite" className="sr-only">
        {addedCount > 0
          ? `${addedCount} more piece${addedCount === 1 ? "" : "s"} added.`
          : ""}
      </p>
    </div>
  );
}
