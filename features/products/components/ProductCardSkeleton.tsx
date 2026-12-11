export default function ProductCardSkeleton({
  variant = "default",
}: {
  /** Mirrors the matching ProductCard variant. */
  variant?: "default" | "quiet";
}) {
  return (
    <div className="chrome-panel overflow-hidden">
      {/* Square, like ProductCard's image well — change the two together. */}
      <div className="chrome-skeleton aspect-square w-full" />
      <div className="flex flex-col gap-1.5 p-3 sm:flex-row sm:items-end sm:justify-between sm:gap-3 md:p-4">
        <div className="flex flex-1 flex-col gap-2">
          <div className="chrome-skeleton h-2.5 w-1/3" />
          <div className="chrome-skeleton h-5 w-2/3" />
        </div>
        <div className="chrome-skeleton h-3.5 w-14" />
      </div>
      {/* Matches the action row on ProductCard so the grid doesn't jump. */}
      {variant === "default" && (
        <div className="grid grid-cols-1 gap-2 px-3 pb-3 sm:grid-cols-2 md:px-4 md:pb-4">
          <div className="chrome-skeleton h-11" />
          <div className="chrome-skeleton hidden h-11 sm:block" />
        </div>
      )}
    </div>
  );
}
