import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Kenterminal", icons: { icon: "/icon-192.png", apple: "/icon-192.png" }, appleWebApp: { capable: true, title: "Kenterminal" } };
export const viewport: Viewport = { themeColor: "#06080b" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
