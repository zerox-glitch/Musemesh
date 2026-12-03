export default function DashboardLoading() {
  return (
    <div className="space-y-5" aria-label="Loading mission control">
      <div className="flex items-center gap-3">
        <div className="skeleton h-11 w-11" />
        <div className="space-y-2">
          <div className="skeleton h-3 w-28" />
          <div className="skeleton h-7 w-44" />
        </div>
      </div>
      <div className="skeleton h-[380px] w-full" />
      <div className="grid grid-cols-3 gap-3">
        <div className="skeleton h-32" />
        <div className="skeleton h-32" />
        <div className="skeleton h-32" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="skeleton h-56" />
        <div className="skeleton h-56" />
        <div className="skeleton h-56" />
      </div>
    </div>
  );
}
