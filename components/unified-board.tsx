import Link from "next/link";
import { Card, Chip, Empty } from "./ui";
import type { LeagueId, UnifiedRow } from "@/lib/unified-picks";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

const FILTERS: { id: "tutte" | "euroleague" | "nba"; label: string }[] = [
  { id: "tutte", label: "Tutte" },
  { id: "euroleague", label: "EuroLeague" },
  { id: "nba", label: "NBA" },
];

export function filterRows(rows: UnifiedRow[], filter: string | undefined) {
  if (filter === "euroleague") return rows.filter((r) => r.league === "EuroLeague");
  if (filter === "nba") return rows.filter((r) => r.league === "NBA");
  return rows;
}

function LeagueChip({ league }: { league: LeagueId }) {
  return <Chip tone={league === "NBA" ? "cyan" : "lime"}>{league === "NBA" ? "NBA" : "EuroLeague"}</Chip>;
}

export function UnifiedBoardView({
  rows,
  basePath,
  filter,
  counts,
}: {
  rows: UnifiedRow[];
  basePath: string;
  filter: string | undefined;
  counts: { euroLeague: number; nba: number };
}) {
  const active = filter === "euroleague" || filter === "nba" ? filter : "tutte";

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.id}
            href={f.id === "tutte" ? basePath : `${basePath}?lega=${f.id}`}
            className={`rounded-full border px-3 py-1 text-[0.7rem] font-semibold transition ${
              active === f.id
                ? "border-lime/40 bg-lime/12 text-lime"
                : "border-white/10 text-white/55 hover:border-white/25 hover:text-white"
            }`}
          >
            {f.label}
          </Link>
        ))}
        <span className="mono ml-auto text-[0.62rem] text-white/35">
          {counts.euroLeague} EuroLeague · {counts.nba} NBA
        </span>
      </div>

      {rows.length === 0 ? (
        <Card className="mt-4">
          <Empty
            title="Nessuna giocata nel filtro"
            hint="Il modello propone solo gare con dati sufficienti: prova a togliere il filtro o torna più tardi."
          />
        </Card>
      ) : (
        <div className="mt-3 overflow-hidden rounded-2xl border border-white/8">
          <div className="hidden grid-cols-[2.2rem_1fr_1.1fr_4.5rem_4.5rem_4.5rem] gap-2 border-b border-white/8 bg-white/3 px-3 py-2 text-[0.58rem] uppercase tracking-[0.12em] text-white/40 lg:grid">
            <span>#</span>
            <span>Partita e giocata</span>
            <span>Mercato</span>
            <span className="text-right">Prob.</span>
            <span className="text-right">Quota</span>
            <span className="text-right">Conf.</span>
          </div>

          {rows.map((row, i) => (
            <Link
              key={row.id}
              href={row.href}
              className="grid grid-cols-[1.8rem_1fr] items-center gap-2 border-b border-white/6 px-3 py-2.5 transition last:border-0 hover:bg-white/4 lg:grid-cols-[2.2rem_1fr_1.1fr_4.5rem_4.5rem_4.5rem]"
            >
              <span className={`mono text-[0.85rem] font-bold ${i < 3 ? "text-lime" : "text-white/40"}`}>{i + 1}</span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <LeagueChip league={row.league} />
                  <span className="mono text-[0.6rem] text-white/40">{row.gameLabel}</span>
                </div>
                <div className="mt-0.5 truncate text-[0.82rem] font-semibold text-white">{row.label}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 lg:hidden">
                  <span className="mono text-[0.62rem] text-white/50">{row.market}</span>
                  <span className="mono text-[0.7rem] font-semibold text-lime">{pct(row.probability)}</span>
                  <span className="mono text-[0.7rem] text-white/70">
                    {row.odds.toFixed(2)} {row.oddsKind === "book" ? "book" : "equa"}
                  </span>
                  {row.edge !== null && row.edge > 0 && (
                    <span className="mono text-[0.62rem] text-mint">+{pct(row.edge)}</span>
                  )}
                  <span className="mono text-[0.62rem] text-white/35">conf. {row.confidence}</span>
                </div>
              </div>

              <div className="hidden lg:block">
                <div className="text-[0.7rem] text-white/55">{row.market}</div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <Chip tone={row.rating === "Forte" ? "lime" : row.rating === "Solido" ? "cyan" : "neutral"}>
                    {row.rating}
                  </Chip>
                  <span className="text-[0.55rem] text-white/30">{row.day}</span>
                </div>
              </div>

              <span className="mono hidden text-right text-[0.85rem] font-semibold text-lime lg:block">
                {pct(row.probability)}
              </span>

              <span className="hidden text-right lg:block">
                <span className="mono block text-[0.85rem] font-semibold text-white">{row.odds.toFixed(2)}</span>
                <span className="block text-[0.52rem] uppercase tracking-wide text-white/30">
                  {row.oddsKind === "book" ? "book" : "equa"}
                </span>
                {row.edge !== null && row.edge > 0 && (
                  <span className="mono block text-[0.55rem] text-mint">+{pct(row.edge)} EV</span>
                )}
              </span>

              <span className="hidden text-right lg:block">
                <span className="mono block text-[0.8rem] text-white/70">{row.confidence}</span>
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/8">
                  <span className="block h-full rounded-full bg-lime" style={{ width: `${row.confidence}%` }} />
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}

      <p className="mt-3 text-[0.62rem] leading-relaxed text-white/35">
        La classifica ordina per confidenza del modello, non per guadagno: la quota EuroLeague è quella equa ricavata
        dalla probabilità (1/probabilità), mentre per l&apos;NBA è il prezzo del book quando disponibile, con il relativo
        EV. I due numeri non sono direttamente confrontabili: la colonna utile è la probabilità.
      </p>
    </>
  );
}
