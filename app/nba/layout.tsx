import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Nav } from "@/nba/components/nav";
import { MobileTabBar } from "@/nba/components/mobile-tab-bar";

export const metadata: Metadata = {
  title: "CourtVision AI — Analista NBA con dati live",
  description:
    "Analista IA per l'NBA: proiezioni, stile di gioco, simulazioni Monte Carlo e probabilità del modello sui dati ufficiali della lega.",
};

export default function NbaLayout({ children }: { children: ReactNode }) {
  return (
    <div className="league-nba min-h-screen">
      <Nav />
      <div className="pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
        {children}
        <footer className="mt-16 border-t border-white/8 bg-black/20">
          <div className="mx-auto max-w-[1400px] px-5 py-10">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div className="max-w-xl">
                <div className="text-sm font-semibold text-white">CourtVision AI · NBA</div>
                <p className="mt-2 text-[0.72rem] leading-relaxed text-fog">
                  Analista statistico per l&apos;NBA. Punteggi, box score, infortuni e notizie arrivano dalle API
                  pubbliche ESPN, le quote dal feed in uso. Le proiezioni sono calcolate on-demand: non sono consigli
                  finanziari né garanzie di risultato.
                </p>
              </div>
              <div className="text-[0.7rem] leading-relaxed text-white/45">
                <div className="font-semibold text-white/70">Gioco responsabile</div>
                <p className="mt-1 max-w-sm">
                  Il gioco è vietato ai minori di 18 anni e può causare dipendenza. Le quote cambiano continuamente:
                  verifica sempre sul book prima di giocare. Non puntare più di quanto puoi permetterti di perdere.
                </p>
                <div className="mt-2 flex gap-3">
                  <Link href="/nba/analyst" className="text-lime/80 hover:text-lime">
                    Analista AI
                  </Link>
                  <Link href="/nba/market" className="text-lime/80 hover:text-lime">
                    Mercato
                  </Link>
                  <Link href="/nba/fonti" className="text-lime/80 hover:text-lime">
                    Fonti
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-8 text-[0.62rem] text-white/25">
              Dati live: API pubbliche ESPN · Quote eque del modello in formato decimale · Nessuna affiliazione con
              l&apos;NBA, ESPN o i bookmaker citati.
            </div>
          </div>
        </footer>
      </div>
      <MobileTabBar />
    </div>
  );
}
