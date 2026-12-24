import { Skeleton } from "@/components/ui/skeleton";
import AdminTableSkeleton from "@/features/admin/components/AdminTableSkeleton";

export default function AdminPreordersLoading() {
  return (
    <div className="flex flex-col gap-12">
      <header className="flex w-full max-w-prose flex-col gap-2">
        <Skeleton className="h-9 w-48 rounded-none" />
        <Skeleton className="h-4 w-full rounded-none" />
      </header>

      <AdminTableSkeleton columns={3} rows={5} minWidth="" />
    </div>
  );
}
