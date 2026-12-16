import type { NextConfig } from "next";

// cacheComponents stays off: every page is private to one signed-in user, so
// there is nothing to share between users and a mistake would leak data.
const nextConfig: NextConfig = {
  // For forbidden(), which shows the no-permission page with status 403.
  experimental: { authInterrupts: true },
  // PDFKit reads its font data from its own folder at run time, so it must not be bundled (C.4 export).
  serverExternalPackages: ["pdfkit"],
  // The export's fonts are read from disk at run time, so the deploy must carry them.
  outputFileTracingIncludes: { "/admin/groups/[id]/export/file": ["./src/features/moderation/fonts/**"] },
  // The browser must always see a new service worker or offline page straight away.
  headers: async () =>
    ["/sw.js", "/icons/offline.html"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
    })),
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
