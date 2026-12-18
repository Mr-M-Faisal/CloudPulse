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
  const theme = (await cookies()).get("cp_theme_" + user.id)?.value;
  return (
    <DashboardSocketProvider key={user.id}>
      <Navbar user={user} theme={theme}>
        {children}
      </Navbar>
    </DashboardSocketProvider>
  );
}
