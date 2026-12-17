// Placeholder of a course card while courses are loading.
export function TreatmentCourseCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4 rounded-card bg-muted p-4">
      <div className="flex items-center gap-4">
        <div className="size-22 shrink-0 animate-pulse rounded-pill bg-neutral motion-reduce:animate-none" />
        <div className="h-8 w-1/2 animate-pulse rounded-control bg-neutral motion-reduce:animate-none" />
      </div>
      <div className="h-px bg-neutral" />
      <div className="flex flex-col gap-2 rounded-card bg-surface p-4">
        <div className="h-8 w-3/4 animate-pulse rounded-control bg-neutral motion-reduce:animate-none" />
        <div className="h-4 w-1/3 animate-pulse rounded-control bg-neutral motion-reduce:animate-none" />
        <div className="h-6 w-2/3 animate-pulse rounded-control bg-neutral motion-reduce:animate-none" />
      </div>
    </div>
  );
}
