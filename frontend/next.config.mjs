import { backendApiUrl } from "./src/lib/backendUrl.mjs";

/** @type {import("next").NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: `${backendApiUrl()}/:path*` },
    ];
  },
};

export default nextConfig;
