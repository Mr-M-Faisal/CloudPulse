import MonitorCard from "@/components/monitors/MonitorCard";
import MonitorForm from "@/components/monitors/MonitorForm";
import RefreshPage from "@/components/reliability/RefreshPage";
import { readProtectedApi } from "@/lib/serverApi";

export default async function MonitorsPage() {
  const { monitors } = await readProtectedApi("/monitors");

  return (
    <section className="grid gap-7">
      <RefreshPage />
      <div>
        <h1 className="text-4xl font-semibold tracking-tight">Endpoint monitors</h1>
        <p className="mt-2 text-slate-400">Check availability and response times for authorized websites and APIs.</p>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="panel p-5"><MonitorForm /></div>
        <div className="grid min-w-0 gap-4">
          {monitors.length ? monitors.map((monitor) => <MonitorCard key={monitor.id} monitor={monitor} />)
            : <p className="panel p-5 text-slate-300">No endpoints are being monitored.</p>}
        </div>
      </div>
    </section>
  );
}
