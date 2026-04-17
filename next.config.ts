import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.backblazeb2.com",
      },
    ],
  },
  // Keep Playwright out of the serverless bundle — it ships Chromium
  // binaries that exceed Vercel's 50MB function size limit. The drivers
  // dynamic-import it and short-circuit on serverless with a clear error.
  serverExternalPackages: ["playwright", "playwright-core"],
};

export default nextConfig;
