import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async headers() {
    const configuredOrigin = process.env.ALLOWED_ORIGIN?.trim();
    const corsHeaders = [
      {
        key: "Access-Control-Allow-Origin",
        value: configuredOrigin || "*",
      },
      {
        key: "Access-Control-Allow-Methods",
        value: "GET,OPTIONS,PATCH,DELETE,POST,PUT",
      },
      {
        key: "Access-Control-Allow-Headers",
        value:
          "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, Idempotency-Key",
      },
    ];

    // Per CORS spec, Allow-Credentials cannot be combined with wildcard '*' origin
    if (configuredOrigin && configuredOrigin !== "*") {
      corsHeaders.unshift({
        key: "Access-Control-Allow-Credentials",
        value: "true",
      });
    }

    return [
      {
        source: "/api/:path*",
        headers: corsHeaders,
      },
    ];
  },
};

export default nextConfig;
