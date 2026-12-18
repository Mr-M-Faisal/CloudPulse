import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { backendApiUrl } from "./backendUrl.mjs";

export async function readProtectedApi(path) {
  const session = (await cookies()).get("cloudpulse_session");
  if (!session) {
    redirect("/login");
  }

  const response = await fetch(`${backendApiUrl()}${path}`, {
    headers: { cookie: `cloudpulse_session=${session.value}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  if (response.status === 401) redirect("/login");
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("CloudPulse API is unavailable.");

  return response.json();
}
