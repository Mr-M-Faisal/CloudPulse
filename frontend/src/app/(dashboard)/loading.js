export default function Loading() {
  return (
    <div role="status" className="grid gap-5">
      <span className="sr-only">Loading dashboard</span>
      <div className="h-9 w-1/2 rounded-lg bg-surface motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((key) => (
          <div key={key} className="panel h-28 motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}
