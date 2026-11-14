import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "CourtVision AI — Analista basket con dati live",
  description:
    "Analista IA per EuroLeague e NBA: proiezioni, stile di gioco, simulazioni Monte Carlo e probabilità del modello sui dati ufficiali delle leghe.",
  applicationName: "CourtVision AI",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "CourtVision", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0a0705",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it">
      <body className="antialiased">{children}</body>
    </html>
  );
}
