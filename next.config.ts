import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Ship the Árfigyelő table built by `prebuild` with the API functions
  // (data/ is not in git). See ensureProducts() in src/lib/match/products.ts.
  outputFileTracingIncludes: {
    "/api/**": ["./data/arfigyelo.db"],
  },
  partialPrefetching: true,
  // Security headers on every response. Framing is refused (clickjacking).
  // A full script CSP is left out on purpose: the theme/language init script
  // is inline and Next.js streams inline scripts, so it would need nonces.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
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
