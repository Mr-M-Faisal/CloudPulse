export default function EmptyState({ icon: Icon, title, description, children, className = "" }) {
  return (
    <section className={`panel grid justify-items-center gap-2 p-6 text-center sm:p-10 ${className}`}>
      <span className="mb-2 grid size-12 place-items-center rounded-2xl bg-brand/9 text-brand">
        <Icon size={22} aria-hidden="true" />
      </span>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {description && <p className="max-w-md text-sm leading-6 text-muted">{description}</p>}
      {children && <div className="mt-3">{children}</div>}
    </section>
  );
}
