/**
 * The pre-order switch as a form field, shared by the create and edit forms.
 * A native checkbox for the same reasons as FeaturedToggle, and like it an
 * unticked box posts nothing at all.
 */
export default function PreordersToggle({
  defaultChecked,
  onDirty,
}: {
  defaultChecked: boolean;
  /** Called on toggle so the unsaved-changes guard arms. */
  onDirty?: () => void;
}) {
  return (
    <label className="border-border flex cursor-pointer items-start gap-3 border p-4">
      <input
        type="checkbox"
        name="preordersEnabled"
        defaultChecked={defaultChecked}
        onChange={onDirty}
        className="accent-foreground mt-0.5 size-4 shrink-0 rounded-none"
      />
      <span>
        <span className="text-foreground block text-sm">
          Take pre-orders when a colour is out of stock
        </span>
        <span className="text-muted-foreground mt-1 block text-xs">
          Customers see a Pre-order button in place of Sold out. Turning this
          off does not affect pre-orders already placed.
        </span>
      </span>
    </label>
  );
}
