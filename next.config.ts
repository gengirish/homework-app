import type { NextConfig } from "next";

// cacheComponents stays off: every page is private to one signed-in user, so
// there is nothing to share between users and a mistake would leak data.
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
