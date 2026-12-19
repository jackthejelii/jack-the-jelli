import { Skeleton } from "@/components/ui/skeleton";
import AdminTableSkeleton from "@/features/admin/components/AdminTableSkeleton";

export default function AdminCouponsLoading() {
  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex w-full max-w-prose flex-col gap-2">
          <Skeleton className="h-9 w-48 rounded-none" />
          <Skeleton className="h-4 w-full rounded-none" />
        </div>
        <Skeleton className="h-10 w-40 rounded-none" />
      </header>

      <AdminTableSkeleton columns={7} rows={5} minWidth="min-w-3xl" />
    </div>
  );
}
