import { notFound } from "next/navigation";
import { readProtectedApi } from "@/lib/serverApi";
import ServerDetail from "@/components/servers/ServerDetail";
export default async function ServerDetailsPage({ params }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  const { server } = await readProtectedApi("/servers/" + id);
  return <ServerDetail key={id} server={server} />;
}
