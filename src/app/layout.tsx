import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BRAND } from "@/lib/config";

export const metadata: Metadata = {
  title: { default: `${BRAND.name} — Custom T-shirts & mugs in Kigali`, template: `%s · ${BRAND.name}` },
  description: "Design your own T-shirts and mugs online. Pay with Mobile Money. Printed, quality-checked and delivered in Kigali.",
};
export const viewport: Viewport = { themeColor: "#2448D8", width: "device-width", initialScale: 1 };

const restoreTheme = `(() => {
  let preference;
  try { preference = localStorage.getItem("hangaprint-theme"); } catch {}
  const system = matchMedia("(prefers-color-scheme: dark)");
  document.documentElement.dataset.theme = preference === "light" || preference === "dark"
    ? preference : system.matches ? "dark" : "light";
})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: restoreTheme }} />
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/fonts/fonts.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
