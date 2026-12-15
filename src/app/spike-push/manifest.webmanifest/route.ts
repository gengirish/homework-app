// The spike's own manifest, so "Add to Home Screen" from /spike-push installs a separate app that opens
// on /spike-push. With the real manifest it would open on / and land on /login.
export function GET() {
  return Response.json(
    {
      id: "/spike-push",
      name: "Push spike",
      short_name: "Push spike",
      start_url: "/spike-push",
      scope: "/spike-push",
      display: "standalone",
      background_color: "#f1f4f8",
      theme_color: "#1d4ed8",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store" } },
  );
}
