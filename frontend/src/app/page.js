import { ArrowDown, ArrowRight, BellRing, Globe2, Pause, Play, Server } from "lucide-react";
import Link from "next/link";
import ServiceStatus from "@/components/dashboard/ServiceStatus";
import PublicAppearance from "@/components/workspace/Appearance";
import Brand from "@/components/layout/Brand";
import InfrastructureScene from "@/components/scene/InfrastructureScene";

const features = [
  { title: "Server telemetry", description: "Track CPU, memory, disk, and network usage as readings arrive.", icon: Server },
  { title: "Endpoint monitoring", description: "Check availability and response times for websites and APIs.", icon: Globe2 },
  { title: "Alerts and incidents", description: "Set thresholds, get notified, and track issues through resolution.", icon: BellRing },
];

function Orbit({ className }) {
  return (
    <div className={`hero-orbit ${className}`}>
      <svg className="orbit-beacon" viewBox="-34 -12 46 24" fill="currentColor">
        <path d="M-33 0 -10 -1.3 -6 0 -10 1.3Z" opacity=".55" />
        <path d="m0 -10 9 8 -8 3 -9 -3Z" />
        <path d="m-8 -2 9 3 -2 9Z" opacity=".38" />
        <path d="m1 1 8 -3 -10 12Z" opacity=".72" />
      </svg>
    </div>
  );
}

export default function Home() {
  return (
    <div className="public-shell min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line">
        <div className="site-wrap flex min-h-[4.65rem] items-center justify-between gap-3">
          <Brand />
          <nav className="flex items-center gap-2 sm:gap-4" aria-label="Main navigation">
            <a href="#capabilities" className="hidden text-sm font-semibold text-muted hover:text-ink sm:inline">Features</a>
            <a href="#service-status" className="text-sm font-semibold text-muted hover:text-ink"><span className="hidden sm:inline">Service </span><span className="max-sm:capitalize">status</span></a>
            <PublicAppearance />
            <Link prefetch={false} href="/login" className="action action-secondary">Sign in</Link>
          </nav>
        </div>
      </header>
      <main className="site-wrap">
        <section className="hero" aria-labelledby="home-heading">
          <div className="hero-atmosphere" aria-hidden="true">
            <Orbit className="orbit-mint" />
            <Orbit className="orbit-violet" />
          </div>
          <div>
            <div className="hero-intro-bar">
              <p className="hero-category"><span aria-hidden="true" /> Infrastructure monitoring</p>
              <label className="hero-motion-control">
                <input type="checkbox" role="switch" aria-label="Background motion" defaultChecked className="sr-only" />
                <span className="motion-running" title="Pause background motion"><Pause size={13} aria-hidden="true" /></span>
                <span className="motion-paused" title="Play background motion"><Play size={13} aria-hidden="true" /></span>
              </label>
            </div>
            <h1 id="home-heading">Your stack,<br /><span>in real time.</span></h1>
            <p className="mt-5 max-w-[29rem] text-[1.08rem] leading-8 text-muted">
              Follow live metrics from your Linux servers, websites, and APIs. Catch downtime and trace incidents back to the source.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link prefetch={false} href="/register" className="action action-primary min-h-12 px-5">Create account <ArrowRight size={17} aria-hidden="true" /></Link>
              <a href="#capabilities" className="inline-flex items-center gap-2 rounded text-sm font-semibold text-ink hover:text-brand">Explore monitoring <ArrowDown size={15} aria-hidden="true" /></a>
            </div>
          </div>
          <InfrastructureScene />
        </section>
        <ServiceStatus />
        <section id="capabilities" aria-label="Monitoring features" className="grid scroll-mt-6 gap-3 pb-12 md:grid-cols-3">
          {features.map(({ title, description, icon: Icon }) => (
            <article className="feature-card" key={title}>
              <span className="feature-icon"><Icon size={21} aria-hidden="true" /></span>
              <div>
                <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
                <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
