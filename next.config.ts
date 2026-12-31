import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{
    source: "/(.*)",
    headers: [
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "same-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ],
  }],
  // These load native or wasm files at run time, so they stay outside the bundle.
  serverExternalPackages: ["@electric-sql/pglite", "pg", "@napi-rs/canvas", "pdfjs-dist", "exceljs"],
  // Read from disk at run time, so the deployment has to carry them.
  outputFileTracingIncludes: { "/**": ["./samples/files/**", "./samples/recorded/**", "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"] },
  // Uploads go up to 4 MB, plus the form around them.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  devIndicators: { position: "bottom-right" },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
