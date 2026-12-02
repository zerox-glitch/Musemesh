import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // MuseMesh is a fully dynamic, authenticated control room.
  // Keep the standard server rendering model (no cacheComponents/PPR).
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  // Tailwind CSS 4 via the Turbopack loader (same as create-next-app).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
