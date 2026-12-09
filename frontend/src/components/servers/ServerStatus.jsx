export default function ServerStatus({ status }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/20 bg-amber-200/10 px-3 py-1 text-xs font-medium text-amber-200">
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {status === "pending" ? "Pending setup" : status}
    </span>
  );
}
