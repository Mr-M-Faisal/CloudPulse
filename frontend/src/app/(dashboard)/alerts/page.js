import Link from "next/link";
import AlertCard from "@/components/alerts/AlertCard";
import AlertRuleForm from "@/components/alerts/AlertRuleForm";
import RefreshPage from "@/components/reliability/RefreshPage";
import { readProtectedApi } from "@/lib/serverApi";

export default async function AlertsPage() {
  const [{ alerts }, { servers }] = await Promise.all([
    readProtectedApi("/alerts"),
    readProtectedApi("/servers"),
  ]);

  return (
    <section className="grid gap-7">
      <RefreshPage />
      <div>
        <h1 className="text-4xl font-semibold tracking-tight">Alert rules</h1>
        <p className="mt-2 text-slate-400">Set CPU, memory, and disk thresholds for registered servers.</p>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="panel p-5">
          {servers.length ? <AlertRuleForm servers={servers} /> : (
            <div className="grid justify-items-start gap-3">
              <p className="text-slate-300">Register a server to configure its alerts.</p>
              <Link href="/servers/add" className="action action-primary">Register server</Link>
            </div>
          )}
        </div>
        <div className="grid min-w-0 gap-4">
          {alerts.length ? alerts.map((rule) => <AlertCard key={rule.id} rule={rule} server={servers.find(({ id }) => id === rule.serverId)} />)
            : <p className="panel p-5 text-slate-300">No alert rules configured.</p>}
        </div>
      </div>
    </section>
  );
}
