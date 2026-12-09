import { ArrowDown, ArrowRight, BellRing, Globe2, Server } from "lucide-react";
import Link from "next/link";
import ServiceStatus from "@/components/dashboard/ServiceStatus";
import Brand from "@/components/layout/Brand";
import InfrastructureScene from "@/components/scene/InfrastructureScene";

const features = [
  { title: "Server telemetry", description: "Track CPU, memory, disk, and network usage as readings arrive.", icon: Server },
  { title: "Endpoint monitoring", description: "Check availability and response times for websites and APIs.", icon: Globe2 },
  { title: "Alerts and incidents", description: "Set thresholds, get notified, and track issues through resolution.", icon: BellRing },
];

export default function Home() {
  return (
    <div className="public-shell min-h-screen">
      <header className="border-b border-line">
        <div className="site-wrap flex min-h-[4.65rem] items-center justify-between gap-3">
          <Brand dark />
          <nav className="flex items-center gap-2 sm:gap-4" aria-label="Main navigation">
            <a href="#service-status" className="hidden text-sm font-semibold text-muted hover:text-ink sm:inline">Service status</a>
            <Link href="/login" className="action action-secondary">Sign in</Link>
          </nav>
        </div>
      </header>
      <main className="site-wrap">
        <section className="hero" aria-labelledby="home-heading">
          <div>
            <h1 id="home-heading">See your <span>infrastructure</span> in real time.</h1>
            <p className="mt-5 max-w-[29rem] text-[1.08rem] leading-8 text-muted">
              Monitor Linux servers, websites, and APIs in one place. See live metrics and get notified when something goes wrong.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/register" className="action action-primary min-h-12 px-5">Create account <ArrowRight size={17} aria-hidden="true" /></Link>
              <a href="#capabilities" className="inline-flex items-center gap-2 rounded text-sm font-semibold text-ink hover:text-brand">Explore features <ArrowDown size={15} aria-hidden="true" /></a>
            </div>
          </div>
          <InfrastructureScene />
        </section>
        <section id="capabilities" aria-label="Monitoring features" className="grid scroll-mt-6 gap-3 pb-12 md:grid-cols-3">
          {features.map(({ title, description, icon: Icon }) => (
            <article className="panel feature-card flex items-start gap-3.5 p-5" key={title}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/9 text-brand"><Icon size={19} aria-hidden="true" /></span>
              <div>
                <h2 className="font-semibold tracking-tight">{title}</h2>
                <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
              </div>
            </article>
          ))}
        </section>
        <div className="pb-12">
          <ServiceStatus />
        </div>
      </main>
    </div>
  );
}
