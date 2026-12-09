import Navbar from "@/components/layout/Navbar";
import { readProtectedApi } from "@/lib/serverApi";

export default async function DashboardLayout({ children }) {
  const { user } = await readProtectedApi("/auth/me");

  return (
    <div className="mx-auto max-w-6xl px-6 md:px-10">
      <Navbar user={user} />
      <main className="py-10 sm:py-14">{children}</main>
    </div>
  );
}
