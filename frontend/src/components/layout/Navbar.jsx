"use client";

import { HeartPulse, GitBranch, Wallet, Boxes, BellRing, Globe2, LayoutGrid, LogOut, Server, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutUser } from "@/services/authService";
import Brand from "./Brand";

const sections = [
  { href: "/dashboard", name: "Overview", icon: LayoutGrid },
  { href: "/servers", name: "Servers", icon: Server },
  { href: "/docker", name: "Docker", icon: Boxes },
  { href: "/monitors", name: "Monitors", icon: Globe2 },
  { href: "/alerts", name: "Alerts", icon: BellRing },
  { href: "/incidents", name: "Incidents", icon: ShieldAlert },
  { href: "/deployments", name: "Deployments", icon: GitBranch },
  { href: "/infrastructure-health", name: "Infrastructure Health", icon: HeartPulse },
  { href: "/costs", name: "Cloud Costs", icon: Wallet },
];

export default function Navbar({ user }) {
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("");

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
    <header className="workspace-sidebar flex flex-col lg:sticky lg:top-0 lg:h-dvh">
      <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:py-7">
        <Brand dark href="/dashboard" />
        <button type="button" onClick={signOut} disabled={busy} className="action border border-white/15 text-white hover:bg-white/10 lg:hidden">
          <LogOut size={16} aria-hidden="true" /> Sign out
        </button>
      </div>
      <nav aria-label="Dashboard navigation" className="workspace-nav flex flex-wrap gap-1 px-3 pb-3 sm:px-5 lg:grid lg:overflow-y-auto lg:gap-2 lg:px-3 lg:pt-5">
        {sections.map(({ href, name, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} data-active={active} aria-current={pathname === href ? "page" : undefined}>
              <Icon size={17} aria-hidden="true" />
              <span className="lg:hidden">{name==="Infrastructure Health"?"Health":name==="Cloud Costs"?"Costs":name==="Deployments"?"Delivery":name}</span><span className="hidden lg:inline">{name}</span>
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto hidden items-center gap-3 border-t border-white/10 px-4 py-5 lg:flex">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#a08aff30] text-xs font-bold text-[#e1d6ff]">{initials}</span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold" title={user.name}>{user.name}</span>
        <button type="button" className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-white/10 disabled:opacity-60" aria-label="Sign out" title="Sign out" onClick={signOut} disabled={busy}>
          <LogOut size={16} aria-hidden="true" />
        </button>
      </div>
      {error && <p role="alert" className="px-4 pb-4 text-sm text-rose-200">{error}</p>}
    </header>
  );
}
