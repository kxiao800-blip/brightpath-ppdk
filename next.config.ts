import type { NextConfig } from "next";

if (process.env.VERCEL_ENV === "production") {
  for (const key of ["ORACLE_USER", "ORACLE_PASSWORD", "ORACLE_CONNECT_STRING", "JWT_SECRET", "BLOB_READ_WRITE_TOKEN"]) {
    if (!process.env[key]) throw new Error(`Missing production setting: ${key}`);
  }
}

const nextConfig: NextConfig = {
  // The Oracle driver loads its own files at run time; keep it out of the bundle.
  serverExternalPackages: ["oracledb"],
  // PWA: allow service worker scope at root when served from /public
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
