import { BellRing } from "lucide-react";
import EmptyState from "@/components/layout/EmptyState";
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
        <h1 className="text-4xl font-bold tracking-[-.05em]">Alert rules</h1>
        <p className="mt-2 text-muted">Set CPU, memory, and disk thresholds for registered servers.</p>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <div id="new-rule" className="panel p-5">
          {servers.length ? (
            <AlertRuleForm servers={servers} />
          ) : (
            <div className="grid justify-items-start gap-3">
              <p className="text-muted">Register a server to configure its alerts.</p>
              <Link href="/servers/add" className="action action-primary">
                Register server
              </Link>
            </div>
          )}
        </div>
        <div className="grid min-w-0 gap-4">
          {alerts.length ? (
            alerts.map((rule) => (
              <AlertCard key={rule.id} rule={rule} server={servers.find(({ id }) => id === rule.serverId)} />
            ))
          ) : (
            <EmptyState
              icon={BellRing}
              title="No alert rules configured"
              description="Create a threshold rule for a server to detect sustained resource usage."
            />
          )}
        </div>
      </div>
    </section>
  );
}
