"use client";
import Link from "next/link";
import { Boxes, Wallet, GitBranch, Server } from "lucide-react";
import { useResource } from "@/components/workspace/resources";
export default function Integrations() {
  const aws = useResource("/costs"),
    delivery = useResource("/deployments");
  return (
    <section className="cp-stack">
      <header>
        <h1>Integrations</h1>
        <p className="mt-2 text-muted">Manage data sources and access from each monitoring page.</p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {[
          [
            Server,
            "Linux agent",
            "/servers",
            "Connect a host",
            "Use a one-time command to stream CPU, memory, disk and network readings.",
          ],
          [
            Boxes,
            "Docker",
            "/docker",
            "Review access",
            "Requires a managed 1.1.0 agent and a local administrator to enable collection.",
          ],
          [
            Wallet,
            "AWS Cost Explorer",
            "/costs",
            aws.error ||
              (!aws.data
                ? "Checking…"
                : !aws.data.principal
                  ? "IAM setup required"
                  : aws.data.accounts.filter((a) => a.enabled).length + " enabled accounts"),
            "Read cached billing and set monthly budgets. Enabling sync may incur AWS charges.",
          ],
          [
            GitBranch,
            "Delivery providers",
            "/deployments",
            delivery.error ||
              (!delivery.data
                ? "Checking…"
                : delivery.data.projects.length
                  ? delivery.data.projects.length + " connected projects"
                  : delivery.data.ready
                    ? "Ready to connect"
                    : "Token encryption key required"),
            "Read GitHub Actions, Vercel and Render history. CodeBuild and CodePipeline use an enabled AWS account.",
          ],
        ].map(([Icon, label, href, status, text]) => (
          <Link key={href} className="panel p-5 cp-stack hover:border-brand" href={href}>
            <Icon className="text-brand" size={21} />
            <h2>{label}</h2>
            <p className="text-muted">{text}</p>
            <span className="text-brand">{status} →</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
