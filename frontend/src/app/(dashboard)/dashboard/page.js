import DashboardOverview from "@/components/dashboard/DashboardOverview";
import { readProtectedApi } from "@/lib/serverApi";

export default async function DashboardPage() {
  const { servers } = await readProtectedApi("/servers");
  return <DashboardOverview servers={servers} />;
}
