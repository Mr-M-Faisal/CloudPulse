export function backendApiUrl() {
  return (process.env.CLOUDPULSE_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5000/api/v1").replace(/\/+$/, "");
}
