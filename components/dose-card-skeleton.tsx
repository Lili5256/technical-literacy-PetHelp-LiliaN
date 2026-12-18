// Placeholder of a Dose Card (Upcoming layout) while doses are loading.
export function DoseCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2 rounded-card border border-info bg-surface px-4 py-2 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <div className="h-5 w-1/2 animate-pulse rounded-control bg-neutral motion-reduce:animate-none" />
        <div className="h-5 w-12 animate-pulse rounded-control bg-neutral motion-reduce:animate-none" />
      </div>
      <div className="h-px bg-neutral" />
      <div className="h-4 w-3/4 animate-pulse rounded-control bg-neutral motion-reduce:animate-none" />
    </div>
  );
}
