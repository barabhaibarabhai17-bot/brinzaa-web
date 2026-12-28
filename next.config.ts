import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.brinzaa.com",
      },
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
  },
  poweredByHeader: false,
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Server-side Firestore reads/writes use src/lib/firestoreRest.ts (REST fetch).
      // Client components importing firebase/firestore are still SSR-evaluated by Next.js,
      // and @firebase/firestore's Node entry pulls in @grpc/grpc-js which crashes in
      // Cloudflare Workers (http2.constants is undefined). Use the Web/ESM entry instead.
      config.resolve = config.resolve || {};
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        "@firebase/firestore$": path.resolve(
          process.cwd(),
          "node_modules/@firebase/firestore/dist/index.esm.js"
        ),
      };
    }
    return config;
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
};

export default nextConfig;
