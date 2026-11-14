"use client";

import { useState } from "react";
import type { BetOffer } from "@/lib/bets";
import { Card, Chip } from "./ui";

const fmtPct = (n: number) => `${(n * 100).toFixed(1)}%`;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Compares a real book price with the model probability.
 * Nothing is fetched and nothing is invented: the user supplies the only
 * number the model cannot know.
 */
export function BetAnalyzer({ offers }: { offers: BetOffer[] }) {
  const [selected, setSelected] = useState(offers[0]?.id ?? "");
  const [raw, setRaw] = useState("");

  const offer = offers.find((o) => o.id === selected);
  const odds = Number(raw.replace(",", "."));
  const valid = Boolean(offer) && Number.isFinite(odds) && odds > 1;
  const implied = valid && offer ? 1 / odds : 0;
  const ev = valid && offer ? offer.probability * odds - 1 : 0;
  const edge = valid && offer ? offer.probability - implied : 0;
  const kelly =
    valid && offer
      ? clamp((offer.probability * (odds - 1) - (1 - offer.probability)) / (odds - 1), 0, 0.25)
      : 0;

  const verdict = !valid
    ? "Inserisci una quota decimale (es. 1,85) per confrontarla con il modello."
    : ev > 0.03
      ? "Il prezzo batte la quota equa: il modello vede valore su questa giocata."
      : ev > -0.02
        ? "Prezzo allineato al modello: margine di errore troppo sottile per un vantaggio."
        : "Il prezzo è sotto la quota equa: la giocata non conviene secondo il modello.";

  return (
    <Card className="border-lime/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="label">Analizza la tua quota</div>
          <p className="mt-1 max-w-xl text-[0.72rem] leading-relaxed text-white/50">
            Scegli un esito del tabellone e inserisci la quota reale del book. Calcoliamo probabilità implicita, edge,
            EV e stake di Kelly. Nessuna quota viene presa da un feed: il prezzo lo inserisci tu.
          </p>
        </div>
        <Chip tone="violet">strumento</Chip>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[1.4fr_0.8fr]">
        <label className="block">
          <span className="label">Esito</span>
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/10 bg-[#120d08] px-3 py-2 text-[0.75rem] text-white outline-none focus:border-lime/40"
          >
            {offers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.gameLabel} · {o.marketLabel} · {o.label} ({o.probability * 100 > 0 ? `${(o.probability * 100).toFixed(0)}%` : "—"})
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Quota del book (decimale)</span>
          <input
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            inputMode="decimal"
            placeholder={offer ? offer.fairOdds.toFixed(2) : "1.85"}
            className="mono mt-1 w-full rounded-lg border border-white/10 bg-[#120d08] px-3 py-2 text-[0.85rem] text-white outline-none focus:border-lime/40"
          />
        </label>
      </div>

      {offer && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2">
            <div className="label text-[0.5rem]">Probabilità modello</div>
            <div className="mono mt-1 text-lg font-bold text-lime">{fmtPct(offer.probability)}</div>
          </div>
          <div className="rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2">
            <div className="label text-[0.5rem]">Quota equa</div>
            <div className="mono mt-1 text-lg font-bold text-white">{offer.fairOdds.toFixed(2)}</div>
          </div>
          <div className="rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2">
            <div className="label text-[0.5rem]">Probabilità implicita</div>
            <div className="mono mt-1 text-lg font-bold text-white/80">{valid ? fmtPct(implied) : "—"}</div>
          </div>
          <div className="rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2">
            <div className="label text-[0.5rem]">EV</div>
            <div className={`mono mt-1 text-lg font-bold ${!valid ? "text-white/40" : ev > 0 ? "text-lime" : "text-rose"}`}>
              {valid ? `${ev > 0 ? "+" : ""}${(ev * 100).toFixed(1)}%` : "—"}
            </div>
          </div>
        </div>
      )}

      {valid && (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.68rem] text-white/50">
          <span>
            Edge: <span className="mono text-white">{edge > 0 ? "+" : ""}{(edge * 100).toFixed(1)} pt</span>
          </span>
          <span>
            Kelly: <span className="mono text-white">{(kelly * 100).toFixed(1)}%</span> del bankroll
          </span>
          <span>
            Quota minima per +3% EV:{" "}
            <span className="mono text-white">{((1.03 / clamp(offer!.probability, 0.02, 0.98))).toFixed(2)}</span>
          </span>
        </div>
      )}

      <p className={`mt-3 text-[0.7rem] leading-relaxed ${valid && ev > 0.03 ? "text-lime/90" : "text-white/45"}`}>
        {verdict}
      </p>
      <p className="mt-1 text-[0.58rem] leading-relaxed text-white/25">
        Kelly è limitato al 25% per non suggerire stake irreali. La probabilità è una stima del modello: nessun esito è
        garantito e la quota equa non è un prezzo offerto da un operatore.
      </p>
    </Card>
  );
}
