import { backendApiUrl } from "./src/lib/backendUrl.mjs";

/** @type {import("next").NextConfig} */
const nextConfig = {
  output: process.env.CLOUDPULSE_STANDALONE === "1" ? "standalone" : undefined,
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: `${backendApiUrl()}/:path*` },
    ];
  },
};

export default nextConfig;
