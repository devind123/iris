import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Database drivers load native/wasm files, so they stay outside the bundle.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  devIndicators: { position: "bottom-right" },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
