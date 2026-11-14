import Link from "next/link";
import type { Game } from "@/nba/lib/espn";
import type { Projection, TeamMetrics } from "@/nba/lib/analytics";
import type { MarketView, Pick } from "@/nba/lib/betting";
import { fmtDate, fmtOdds, fmtPct, fmtTime } from "@/nba/lib/format";
import { Chip, TeamLogo, cn } from "./ui";

export function GameCard({
  game,
  home,
  away,
  projection,
  market,
  pick,
}: {
  game: Game;
  home?: TeamMetrics;
  away?: TeamMetrics;
  projection?: Projection;
  market?: MarketView | null;
  pick?: Pick;
}) {
  const live = game.status.state === "in";
  const done = game.status.completed;
  const homeProj = projection ? projection.homeProb : 0.5;

  return (
    <Link href={`/nba/game/${game.id}`} className="group block">
      <div className="card relative h-full overflow-hidden p-4 transition-colors group-hover:border-lime/35">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[0.68rem] text-fog">
            {live ? (
              <Chip tone="rose">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-rose" />
                LIVE {game.status.displayClock ?? ""}
              </Chip>
            ) : done ? (
              <Chip tone="neutral">Finale</Chip>
            ) : (
              <span className="mono">
                {fmtDate(game.date)} · {fmtTime(game.date)}
              </span>
            )}
            {game.broadcast && <span className="hidden truncate text-white/35 sm:inline">· {game.broadcast}</span>}
          </div>
          {market && <span className="text-[0.6rem] text-white/30">{market.provider}</span>}
        </div>

        <div className="mt-3 space-y-2">
          {[game.away, game.home].map((t, i) => {
            const isHome = i === 1;
            const score = done || live ? t.score : undefined;
            return (
              <div key={t.id} className="flex items-center gap-2.5">
                <TeamLogo src={t.logo} alt={t.abbr} size={26} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[0.86rem] font-semibold text-white">{t.shortName}</span>
                    {isHome && <span className="text-[0.55rem] uppercase tracking-wider text-fog">casa</span>}
                  </div>
                  <div className="mono text-[0.62rem] text-fog">
                    {t.records.overall ?? "—"}
                    {!isHome && t.records.away ? ` · ${t.records.away}` : ""}
                    {isHome && t.records.home ? ` · ${t.records.home}` : ""}
                  </div>
                </div>
                <div className="mono text-right text-lg font-bold text-white">
                  {typeof score === "number" ? score : projection ? (isHome ? projection.homePts.toFixed(0) : projection.awayPts.toFixed(0)) : "—"}
                </div>
              </div>
            );
          })}
        </div>

        {market && (
          <div className="mt-3 flex items-center gap-2 text-[0.66rem]">
            <Chip tone={market.homeSpread !== undefined && market.homeSpread < 0 ? "lime" : "neutral"}>
              {market.homeSpread !== undefined ? `${market.homeSpread > 0 ? "+" : ""}${market.homeSpread}` : "n/d"}
            </Chip>
            <Chip tone="neutral">O/U {market.total ?? "n/d"}</Chip>
            {market.homeML && <Chip tone="neutral">ML EU {fmtOdds(market.homeML.american)}</Chip>}
          </div>
        )}

        {projection && (
          <div className="mt-3 border-t border-white/5 pt-3">
            <div className="flex items-center justify-between text-[0.62rem] text-fog">
              <span>
                {game.home.abbr} <span className="mono text-lime">{fmtPct(homeProj, 0)}</span>
              </span>
              <span className="text-white/30">modello</span>
              <span>
                <span className="mono text-cyan">{fmtPct(1 - homeProj, 0)}</span> {game.away.abbr}
              </span>
            </div>
            <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-white/8">
              <div className="bg-lime/80" style={{ width: `${homeProj * 100}%` }} />
              <div className="bg-cyan/60" style={{ width: `${(1 - homeProj) * 100}%` }} />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[0.6rem] text-white/35">
              <span className="mono">tot {projection.total.toFixed(0)}</span>
              {away && home && <span className="mono">{home.pace.toFixed(0)} poss.</span>}
            </div>
          </div>
        )}

        {pick && (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-lime/20 bg-lime/[0.06] px-2.5 py-1.5">
            <span className="truncate text-[0.68rem] font-semibold text-lime">{pick.label}</span>
            <span className={cn("mono shrink-0 pl-2 text-[0.65rem] font-bold", pick.ev > 0.04 ? "text-lime" : "text-amber")}>
              EV +{(pick.ev * 100).toFixed(1)}%
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
