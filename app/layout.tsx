import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";
import { Nav } from "@/components/nav";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { PwaRegister } from "@/components/pwa-register";

export const metadata: Metadata = {
  title: "CourtVision AI — Analista EuroLeague con dati live",
  description:
    "Analista IA per l'EuroLeague: proiezioni, stile di gioco, heat map dei tiri, simulazioni Monte Carlo e probabilità del modello sui dati ufficiali della lega.",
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
      <body className="antialiased">
        <Nav />
        <div className="pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
          {children}
        <footer className="mt-16 border-t border-white/8 bg-black/20">
          <div className="mx-auto max-w-[1400px] px-5 py-10">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div className="max-w-xl">
                <div className="text-sm font-semibold text-white">CourtVision AI</div>
                <p className="mt-2 text-[0.72rem] leading-relaxed text-fog">
                  Analista statistico per l&apos;EuroLeague. I dati arrivano dalle API pubbliche ufficiali della lega
                  (punteggi, play-by-play, tiri con coordinate, box score, classifiche) e le notizie dal feed Eurohoops.
                  Le proiezioni sono calcolate on-demand: non sono consigli finanziari né garanzie di risultato.
                </p>
              </div>
              <div className="text-[0.7rem] leading-relaxed text-white/45">
                <div className="font-semibold text-white/70">Gioco responsabile</div>
                <p className="mt-1 max-w-sm">
                  Il gioco è vietato ai minori di 18 anni e può causare dipendenza. Le quote cambiano continuamente:
                  verifica sempre sul book prima di giocare. Non puntare più di quanto puoi permetterti di perdere.
                </p>
                <div className="mt-2 flex gap-3">
                  <Link href="/analyst" className="text-lime/80 hover:text-lime">
                    Analista AI
                  </Link>
                  <Link href="/market" className="text-lime/80 hover:text-lime">
                    Probabilità
                  </Link>
                  <Link href="/fonti" className="text-lime/80 hover:text-lime">
                    Fonti
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-8 text-[0.62rem] text-white/25">
              Dati live: API pubbliche EuroLeague Basketball · Notizie: feed Eurohoops · Riferimenti: EuroLeague Stats,
              RealGM, BasketNews, Proballers · Quote eque del modello in formato decimale · Nessuna affiliazione con
              EuroLeague Basketball, Eurohoops o i bookmaker citati.
            </div>
          </div>
        </footer>
        </div>
        <MobileTabBar />
        <PwaRegister />
      </body>
    </html>
  );
}
