import type { Metadata, Viewport } from "next";

import { RegisterServiceWorker } from "@/features/pwa/register-service-worker";

import "./globals.css";

export const metadata: Metadata = {
  title: "ClassChat",
  description: "Group messages for your classes",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "ClassChat" },
};

// The --accent token in components.css.
export const viewport: Viewport = { themeColor: "#1d4ed8" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
