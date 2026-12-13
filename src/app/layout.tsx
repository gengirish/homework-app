import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Homework App",
  description: "Homework, submissions and results for one school",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
