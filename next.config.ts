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
