import { backendApiUrl } from "./src/lib/backendUrl.mjs";

/** @type {import("next").NextConfig} */
const nextConfig = {
  output: process.env.CLOUDPULSE_STANDALONE === "1" ? "standalone" : undefined,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
    ] }];
  },
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: `${backendApiUrl()}/:path*` },
    ];
  },
};

export default nextConfig;
