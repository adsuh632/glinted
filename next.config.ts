import type { NextConfig } from "next";

// cacheComponents is off: every screen reads from the browser's localStorage,
// so there is nothing useful to prerender per route.
const nextConfig: NextConfig = {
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
