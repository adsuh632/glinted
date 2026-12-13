import type { NextConfig } from "next";

// cacheComponents is off: every screen reads from the browser's localStorage,
// so there is nothing useful to prerender per route.
const nextConfig: NextConfig = {
  // The idle dev badge would sit on the profile avatar (bottom-left) or the Ask Glinted
  // button (bottom-right). Errors still show.
  devIndicators: false,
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
