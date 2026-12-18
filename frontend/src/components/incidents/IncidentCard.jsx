import RetryEmail from "./RetryEmail";
import AcknowledgeButton from "./AcknowledgeButton";

const label = {
  docker: "Container",
  budget: "Budget",
  pipeline: "Pipeline",
  offline: "Agent offline",
  threshold: "Threshold",
  monitor: "Endpoint check",
};
import { Stamp } from "../workspace/UI";

function IncidentTime({ value }) {
  return <Stamp value={value} />;
}

export default function IncidentCard({ incident }) {
  const resolved = incident.status === "resolved";
  return (
    <article id={incident.id} className="panel grid gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">{label[incident.sourceType]}</p>
          <h2 className="mt-1 text-xl font-semibold wrap-anywhere">{incident.title}</h2>
        </div>
        <span className={`rounded-md bg-canvas px-2 py-1 text-sm ${resolved ? "text-brand" : "text-danger"}`}>
          {resolved ? "Resolved" : "Open"}
        </span>
      </div>
      <p className="text-sm text-muted">{incident.detail}</p>
      {incident.resolution && <p className="text-sm text-success">{incident.resolution}</p>}
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted">Opened</dt>
          <dd>
            <IncidentTime value={incident.openedAt} />
          </dd>
        </div>
        {incident.resolvedAt && (
          <div>
            <dt className="text-muted">Resolved</dt>
            <dd>
              <IncidentTime value={incident.resolvedAt} />
            </dd>
          </div>
        )}
        {incident.acknowledgedAt && (
          <div>
            <dt className="text-muted">Acknowledged</dt>
            <dd>
              <IncidentTime value={incident.acknowledgedAt} />
            </dd>
          </div>
        )}
      </dl>
      {(incident.emailStatus.opened || incident.emailStatus.resolved) && (
        <p className="text-sm text-muted">
          Email{incident.emailStatus.opened && ` · Opened: ${incident.emailStatus.opened}`}
          {incident.emailStatus.resolved && ` · Recovery: ${incident.emailStatus.resolved}`}
        </p>
      )}
      {incident.retryableEmail && <RetryEmail id={incident.id} event={incident.retryableEmail} />}
      {!resolved && !incident.acknowledgedAt && <AcknowledgeButton id={incident.id} />}
    </article>
  );
}
