"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutUser } from "@/services/authService";
import Brand from "./Brand";

const sections = [
  { href: "/dashboard", name: "Overview" },
  { href: "/servers", name: "Servers" },
  { href: "/monitors", name: "Monitors" },
  { href: "/alerts", name: "Alerts" },
  { href: "/incidents", name: "Incidents" },
];

export default function Navbar({ user }) {
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await logoutUser();
      window.location.assign("/login");
    } catch {
      setError("Could not sign out. Try again.");
      setBusy(false);
    }
  }

  return (
    <header className="border-b border-white/10 py-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <Brand />
        <nav aria-label="Dashboard navigation" className="order-last flex w-full flex-wrap gap-1 lg:order-0 lg:w-auto">
          {sections.map(({ href, name }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${active ? "bg-teal-300/10 text-teal-300" : "text-slate-300 hover:bg-white/10"}`}>
                {name}
              </Link>
            );
          })}
        </nav>
        <div className="flex max-w-full items-center gap-3">
          <span className="max-w-40 truncate text-sm text-slate-300">{user.name}</span>
          <button type="button" className="action action-secondary shrink-0" onClick={signOut} disabled={busy}>Sign out</button>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
    </header>
  );
}
