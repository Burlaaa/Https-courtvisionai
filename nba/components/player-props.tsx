import Link from "next/link";
import type { PlayerPerformance } from "@/nba/lib/player-props";
import { fmtPct } from "@/nba/lib/format";
import { bet365Url } from "@/nba/lib/bet365";
import { Bet365Button } from "./bet365-button";
import { Chip, Empty, Meter, Stat, TeamLogo, cn } from "./ui";

const ratingTone = (rating: PlayerPerformance["rating"]) => (rating === "Forte" ? "lime" : "cyan");

export function PlayerPerformanceCard({
  item,
  compact = false,
}: {
  item: PlayerPerformance;
  compact?: boolean;
}) {
  return (
    <div className="card relative overflow-hidden p-4">
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-[2px]",
          item.rating === "Forte" ? "bg-lime" : "bg-cyan",
        )}
      />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Chip tone={ratingTone(item.rating)}>{item.rating}</Chip>
          <Chip tone="neutral">{item.metricLabel}</Chip>
        </div>
        <Link href={`/nba/game/${item.gameId}`} className="mono text-[0.66rem] text-white/45 hover:text-lime">
          {item.gameLabel} ↗
        </Link>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <TeamLogo src={item.headshot} alt={item.playerName} size={40} />
        <div className="min-w-0">
          <Link
            href={`/nba/player/${item.playerId}`}
            className="block truncate text-[1rem] font-semibold leading-tight text-white hover:text-lime"
          >
            {item.playerName}
          </Link>
          <div className="mono mt-0.5 text-[0.64rem] text-fog">
            {item.teamAbbr} vs {item.opponentAbbr}
          </div>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-white/7 bg-white/[0.025] px-3 py-2.5">
        <div className="label text-[0.55rem]">Linea consigliata</div>
        <div className="mt-0.5 flex items-baseline justify-between gap-2">
          <span className="text-[1.18rem] font-bold leading-tight text-white">{item.lineLabel}</span>
          <span className="mono text-[0.62rem] text-white/35">sopra {item.line.toFixed(1)}</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Prob." value={fmtPct(item.probability, 1)} tone="lime" />
        <Stat label="Proiezione" value={item.expected.toFixed(1)} sub={item.metricLabel.toLowerCase()} tone="cyan" />
        <Stat label="Quota equa" value={item.fairOdds.toFixed(2)} />
        <Stat label="Min. +3% EV" value={item.minOdds.toFixed(2)} tone="cyan" />
      </div>

      <div className="mt-3 rounded-xl border border-lime/15 bg-lime/[0.04] px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="label">La bet è da fare?</span>
          <Chip tone={item.rating === "Forte" ? "lime" : "cyan"}>Sì, se ≥ {item.minOdds.toFixed(2)}</Chip>
        </div>
        <p className="mt-1.5 text-[0.66rem] leading-relaxed text-white/55">{item.recommendation}</p>
      </div>

      <div className="mt-3 space-y-1">
        <div className="flex items-center justify-between text-[0.58rem] text-fog">
          <span>Sicurezza stimata</span>
          <span className="mono">{item.sample} gare</span>
        </div>
        <Meter value={item.probability * 100} tone={item.rating === "Forte" ? "lime" : "cyan"} />
      </div>

      {!compact && <p className="mt-3 text-[0.7rem] leading-relaxed text-white/55">{item.rationale}</p>}

      <p className="mt-3 border-t border-white/5 pt-2 text-[0.58rem] leading-relaxed text-white/30">
        Stima del modello, non quota del book. La quota equa è 1/probabilità; sopra {item.minOdds.toFixed(2)} il
        modello stimerebbe un EV di almeno il 3%.
      </p>

      <Bet365Button
        href={bet365Url()}
        label={`${item.playerName} ${item.lineLabel}`}
        gameLabel={item.gameLabel}
        compact={compact}
      />
    </div>
  );
}

export function PlayerPerformanceList({
  items,
  compact = false,
  className = "",
}: {
  items: PlayerPerformance[];
  compact?: boolean;
  className?: string;
}) {
  if (!items.length) {
    return (
      <Empty
        title="Nessuna prestazione abbastanza sicura"
        hint="Servono almeno 5 gare, nessun infortunio aperto e una linea con probabilità di modello tra 75% e 84%."
      />
    );
  }
  return (
    <div className={cn("grid gap-3 md:grid-cols-2 xl:grid-cols-3", className)}>
      {items.map((item) => (
        <PlayerPerformanceCard key={`${item.playerId}-${item.metric}`} item={item} compact={compact} />
      ))}
    </div>
  );
}
