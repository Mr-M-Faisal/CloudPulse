import AcknowledgeButton from "./AcknowledgeButton";

const label = { offline: "Agent offline", threshold: "Threshold", monitor: "Endpoint check" };
const date = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

function IncidentTime({ value }) {
  return <time dateTime={value}>{date.format(new Date(value))} UTC</time>;
}

export default function IncidentCard({ incident }) {
  const resolved = incident.status === "resolved";
  return (
    <article className="panel grid gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-400">{label[incident.sourceType]}</p>
          <h2 className="mt-1 text-xl font-semibold wrap-anywhere">{incident.title}</h2>
        </div>
        <span className={`rounded-md bg-white/5 px-2 py-1 text-sm ${resolved ? "text-teal-300" : "text-rose-300"}`}>
          {resolved ? "Resolved" : "Open"}
        </span>
      </div>
      <p className="text-sm text-slate-300">{incident.detail}</p>
      {incident.resolution && <p className="text-sm text-teal-200">{incident.resolution}</p>}
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="text-slate-400">Opened</dt><dd><IncidentTime value={incident.openedAt} /></dd></div>
        {incident.resolvedAt && <div><dt className="text-slate-400">Resolved</dt><dd><IncidentTime value={incident.resolvedAt} /></dd></div>}
        {incident.acknowledgedAt && <div><dt className="text-slate-400">Acknowledged</dt><dd><IncidentTime value={incident.acknowledgedAt} /></dd></div>}
      </dl>
      {(incident.emailStatus.opened || incident.emailStatus.resolved) && (
        <p className="text-sm text-slate-400">
          Email{incident.emailStatus.opened && ` · Opened: ${incident.emailStatus.opened}`}
          {incident.emailStatus.resolved && ` · Recovery: ${incident.emailStatus.resolved}`}
        </p>
      )}
      {!resolved && !incident.acknowledgedAt && <AcknowledgeButton id={incident.id} />}
    </article>
  );
}
