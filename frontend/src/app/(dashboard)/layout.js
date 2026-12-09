import Navbar from "@/components/layout/Navbar";
import { DashboardSocketProvider } from "@/components/dashboard/DashboardSocketProvider";
import { readProtectedApi } from "@/lib/serverApi";

export default async function DashboardLayout({ children }) {
  const { user } = await readProtectedApi("/auth/me");
  return (
    <div className="workspace-shell min-h-dvh lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
      <a href="#workspace-content" className="sr-only z-10 focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded-lg focus:bg-surface focus:p-3">Skip to content</a>
      <Navbar user={user} />
      <DashboardSocketProvider>
        <main id="workspace-content" className="mx-auto w-full max-w-[95rem] min-w-0 px-4 py-7 sm:px-8 sm:py-10 xl:px-12">{children}</main>
      </DashboardSocketProvider>
    </div>
  );
}
