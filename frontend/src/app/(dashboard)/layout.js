import { Suspense } from "react";
import Loading from "./loading";
import { cookies } from "next/headers";
import Navbar from "@/components/layout/Navbar";
import { DashboardSocketProvider } from "@/components/dashboard/DashboardSocketProvider";
import { readProtectedApi } from "@/lib/serverApi";
import "./workspace.css";

export default function DashboardLayout({ children }) {
  return (
    <Suspense fallback={<div className="cp p-5"><Loading /></div>}>
      <AuthenticatedWorkspace>{children}</AuthenticatedWorkspace>
    </Suspense>
  );
}

async function AuthenticatedWorkspace({ children }) {
  const { user } = await readProtectedApi("/auth/me");
  const jar = await cookies();
  const [deviceTheme, deviceAccent] = (jar.get("cp_look")?.value || "").split(".");
  const theme = jar.get("cp_theme_" + user.id)?.value ?? (deviceTheme || undefined);
  const accent = jar.get("cp_accent_" + user.id)?.value ?? deviceAccent;
  return (
    <DashboardSocketProvider key={user.id}>
      <Navbar user={user} theme={theme} accent={accent}>
        {children}
      </Navbar>
    </DashboardSocketProvider>
  );
}
