"use client";

import { useMemo, useState } from "react";
import {
  BUILDER_MAX_LEGS,
  combineBuilderLegs,
  combinedBookOdds,
  type BuilderLeg,
} from "@/nba/lib/bet-builder";
import { fmtPct } from "@/nba/lib/format";
import { Bet365Button } from "./bet365-button";
import { Card, Chip, Empty, Meter, Stat, cn } from "./ui";

type Filter = "all" | "book" | "prop";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Tutte" },
  { id: "book", label: "Quote book" },
  { id: "prop", label: "Giocatori" },
];

const kindLabel = (kind: BuilderLeg["kind"]) => (kind === "prop" ? "Prop modello" : "Quota book");

export function BetBuilder({ legs, bet365Href }: { legs: BuilderLeg[]; bet365Href: string }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [bookInput, setBookInput] = useState("");

  const selected = useMemo(
    () =>
      selectedIds
        .map((id) => legs.find((leg) => leg.id === id))
        .filter((leg): leg is BuilderLeg => Boolean(leg)),
    [legs, selectedIds],
  );
  const selectedGames = new Set(selected.map((leg) => leg.gameId));
  const autoBook = combinedBookOdds(selected);
  const parsedBook = Number(bookInput.replace(",", "."));
  const manualBook = bookInput.trim() && Number.isFinite(parsedBook) && parsedBook > 1 ? parsedBook : null;
  const comparisonBook = manualBook ?? autoBook;
  const result = combineBuilderLegs(selected, comparisonBook);
  const visible = legs.filter((leg) => filter === "all" || leg.kind === filter);

  function toggle(leg: BuilderLeg) {
    setSelectedIds((ids) => {
      if (ids.includes(leg.id)) return ids.filter((id) => id !== leg.id);
      if (ids.length >= BUILDER_MAX_LEGS) return ids;
      const current = ids
        .map((id) => legs.find((row) => row.id === id))
        .filter((row): row is BuilderLeg => Boolean(row));
      if (current.some((row) => row.gameId === leg.gameId)) return ids;
      return [...ids, leg.id];
    });
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
      <Card padded={false} className="overflow-hidden">
        <div className="border-b border-white/8 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="label">Scegli le giocate</div>
              <p className="mt-1 text-[0.7rem] leading-relaxed text-white/45">
                Fino a {BUILDER_MAX_LEGS} giocate, una sola per partita. La combinazione assume indipendenza: per questo
                non puoi sommare due bet della stessa partita.
              </p>
            </div>
            <Chip tone={selected.length ? "lime" : "neutral"}>
              {selected.length}/{BUILDER_MAX_LEGS}
            </Chip>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[0.65rem] transition",
                  filter === item.id
                    ? "border-lime/30 bg-lime/10 text-lime"
                    : "border-white/10 bg-white/[0.02] text-white/50 hover:text-white",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[68vh] divide-y divide-white/5 overflow-y-auto">
          {visible.map((leg) => {
            const active = selectedIds.includes(leg.id);
            const gameTaken = !active && selectedGames.has(leg.gameId);
            const maxed = !active && selected.length >= BUILDER_MAX_LEGS;
            const disabled = gameTaken || maxed;
            return (
              <div key={leg.id} className={cn("px-4 py-3.5 transition", active && "bg-lime/[0.035]")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Chip tone={leg.kind === "prop" ? "cyan" : "neutral"}>{kindLabel(leg.kind)}</Chip>
                    <span className="mono text-[0.6rem] text-white/35">{leg.gameLabel}</span>
                  </div>
                  {active && <span className="mono text-[0.58rem] uppercase tracking-wider text-lime">in combinazione</span>}
                </div>
                <div className="mt-2 text-[0.88rem] font-semibold leading-snug text-white">{leg.label}</div>
                <div className="mono mt-0.5 text-[0.62rem] text-fog">{leg.detail}</div>

                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  <Stat label="Prob." value={fmtPct(leg.probability, 1)} tone="lime" />
                  <Stat label="Quota equa" value={leg.fairOdds.toFixed(2)} />
                  <Stat label="Min. +3% EV" value={leg.minOdds.toFixed(2)} tone="cyan" />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[0.62rem] leading-relaxed text-white/30">
                    {leg.bookOdds ? `Quota book ${leg.bookOdds.toFixed(2)}` : "Quota book non disponibile nel feed"}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggle(leg)}
                    disabled={disabled}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-[0.66rem] font-medium transition",
                      active
                        ? "border-rose/30 bg-rose/10 text-rose hover:bg-rose/15"
                        : disabled
                          ? "cursor-not-allowed border-white/6 bg-white/[0.015] text-white/20"
                          : "border-lime/25 bg-lime/[0.05] text-lime hover:bg-lime/10",
                    )}
                  >
                    {active ? "Rimuovi" : gameTaken ? "Già scelta una bet di questa partita" : maxed ? "Massimo raggiunto" : "Aggiungi"}
                  </button>
                </div>
              </div>
            );
          })}
          {!visible.length && (
            <div className="p-4">
              <Empty title="Nessuna giocata in questa categoria" hint="Cambia filtro o torna più tardi, quando il feed avrà nuove quote." />
            </div>
          )}
        </div>
      </Card>

      <div className="space-y-3">
        <Card>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="label">La tua bet</div>
              <div className="mt-1 text-sm font-semibold text-white">
                {selected.length ? `${selected.length} giocat${selected.length === 1 ? "a" : "e"}` : "Nessuna giocata selezionata"}
              </div>
            </div>
            <Chip tone={selected.length ? result.tone : "neutral"}>
              {selected.length ? `Fattibilità ${result.feasibility.toLowerCase()}` : "—"}
            </Chip>
          </div>

          {selected.length ? (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Stat label="Prob. modello" value={fmtPct(result.probability, 1)} tone="lime" />
                <Stat label="Fattibilità" value={result.feasibility} tone={result.tone} />
                <Stat label="Quota equa" value={result.fairOdds.toFixed(2)} />
                <Stat label="Min. +3% EV" value={result.minOdds.toFixed(2)} tone="cyan" />
              </div>

              <div className="mt-3">
                <label className="label" htmlFor="parlay-book-odds">
                  Quota book del parlay (opzionale)
                </label>
                <input
                  id="parlay-book-odds"
                  inputMode="decimal"
                  value={bookInput}
                  onChange={(event) => setBookInput(event.target.value)}
                  placeholder={autoBook ? autoBook.toFixed(2) : "es. 8.50"}
                  className="mono mt-1.5 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none placeholder:text-white/20 focus:border-lime/40"
                />
                <p className="mt-1.5 text-[0.6rem] leading-relaxed text-white/30">
                  {manualBook
                    ? "Quota inserita da te: il calcolo dell'EV usa questo prezzo."
                    : autoBook
                      ? `Nessun prezzo inserito: uso il prodotto delle quote book selezionate (${autoBook.toFixed(2)}).`
                      : "Le prop non hanno una quota book nel feed. Inserisci la quota del parlay per confrontare l'EV."}
                </p>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <Stat label="Quota confronto" value={comparisonBook ? comparisonBook.toFixed(2) : "—"} />
                <Stat
                  label="EV stimato"
                  value={result.ev === null ? "—" : `${result.ev >= 0 ? "+" : ""}${(result.ev * 100).toFixed(1)}%`}
                  tone={result.ev !== null && result.ev >= 0 ? "lime" : result.ev !== null ? "rose" : "neutral"}
                />
                <Stat
                  label="Edge"
                  value={result.edge === null ? "—" : `${result.edge >= 0 ? "+" : ""}${(result.edge * 100).toFixed(1)}%`}
                  tone={result.edge !== null && result.edge >= 0 ? "cyan" : "neutral"}
                />
              </div>

              <div className="mt-3">
                <div className="flex items-center justify-between text-[0.6rem] text-fog">
                  <span>Probabilità combinata</span>
                  <span className="mono">{fmtPct(result.probability, 1)}</span>
                </div>
                <Meter value={result.probability * 100} tone={result.tone} />
                <p className="mt-2 text-[0.6rem] leading-relaxed text-white/30">
                  La percentuale è una stima del motore, non una garanzia. Se il book paga meno della quota minima,
                  il modello non vede valore.
                </p>
              </div>

              <div className="mt-3 border-t border-white/5 pt-3">
                <div className="label">Perché queste giocate</div>
                <ul className="mt-1.5 space-y-1.5">
                  {selected.map((leg) => (
                    <li key={leg.id} className="flex gap-2 text-[0.65rem] leading-relaxed text-white/55">
                      <span className="mt-[0.38rem] h-1 w-1 shrink-0 rounded-full bg-lime/60" />
                      <span>
                        <strong className="font-medium text-white/75">{leg.label}:</strong> {leg.rationale}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <Bet365Button
                href={bet365Href}
                label={selected.map((leg) => leg.label).join(" + ")}
                gameLabel="Parlay"
                odds={comparisonBook ? comparisonBook.toFixed(2) : undefined}
                note
              />
            </>
          ) : (
            <div className="mt-3">
              <Empty
                title="Costruisci la tua combinazione"
                hint="Aggiungi una bet per partita: il motore calcola probabilità, quota equa, quota minima e, se la inserisci, l'EV sulla quota del book."
              />
            </div>
          )}
        </Card>

        <Card>
          <div className="label">Come leggerla</div>
          <ul className="mt-2 space-y-1.5 text-[0.68rem] leading-relaxed text-white/50">
            <li>• Una sola giocata per partita: due bet dello stesso match non sono indipendenti.</li>
            <li>• La probabilità combinata è il prodotto delle probabilità del modello.</li>
            <li>• Quota minima = 1,03 / probabilità: sotto quel prezzo non c&apos;è il 3% di EV cercato.</li>
            <li>• Le prop giocatori sono stime: inserisci tu la quota del book per valutare l&apos;EV.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
