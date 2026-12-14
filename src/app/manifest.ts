import type { MetadataRoute } from "next";

// Colours are the --accent and --bg tokens in src/app/components.css (a manifest cannot read CSS).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Homework App",
    short_name: "Homework",
    description: "Homework, submissions and results for one school",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f1f4f8",
    theme_color: "#1d4ed8",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
