import Link from "next/link";
import ServiceStatus from "@/components/dashboard/ServiceStatus";
import Brand from "@/components/layout/Brand";

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl px-6 md:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 py-6">
        <Brand />
        <Link href="/login" className="action action-secondary">Sign in</Link>
      </header>
      <main className="grid items-start gap-10 py-16 md:grid-cols-[1.1fr_1fr] md:py-24">
        <div>
          <h1 className="max-w-md text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
            Infrastructure monitoring
          </h1>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-slate-300">
            Create an account to register and manage your Linux servers.
          </p>
          <Link href="/register" className="action action-primary mt-7">Create account</Link>
        </div>
        <ServiceStatus />
      </main>
    </div>
  );
}
