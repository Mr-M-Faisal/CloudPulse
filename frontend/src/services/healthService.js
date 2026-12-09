const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api/v1";

export async function getServiceHealth() {
  try {
    const response = await fetch(`${apiUrl.replace(/\/$/, "")}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const health = await response.json();

    if (response.ok && health.status === "ok" && health.database === "connected") {
      return { api: "Reachable", database: "Connected" };
    }

    if (response.status === 503 && health.database === "disconnected") {
      return { api: "Reachable", database: "Disconnected" };
    }
  } catch {
    return { api: "Unavailable", database: "Unknown" };
  }

  return { api: "Unexpected response", database: "Unknown" };
}
