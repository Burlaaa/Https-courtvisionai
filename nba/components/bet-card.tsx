import Link from "next/link";
import type { Pick } from "@/nba/lib/betting";
import { fmtOdds, fmtPct } from "@/nba/lib/format";
import { bet365Url } from "@/nba/lib/bet365";
import { Bet365Button } from "./bet365-button";
import { Chip, Meter, cn } from "./ui";

const ratingTone = (rating: Pick["rating"]) =>
  rating === "Forte" ? "lime" : rating === "Solido" ? "cyan" : "neutral";

const KIND_LABEL: Record<Pick["kind"], string> = {
  spread: "Spread",
  total: "Totale",
  ml: "Vincente",
};

export function PickCard({ pick, compact = false }: { pick: Pick; compact?: boolean }) {
  return (
    <div className="card relative overflow-hidden p-4">
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-[2px]",
          pick.rating === "Forte" ? "bg-lime" : pick.rating === "Solido" ? "bg-cyan" : "bg-white/20",
        )}
      />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Chip tone={ratingTone(pick.rating)}>{pick.rating}</Chip>
          <span className="text-[0.65rem] uppercase tracking-wider text-fog">{KIND_LABEL[pick.kind]}</span>
        </div>
        <Link href={`/nba/game/${pick.gameId}`} className="mono text-[0.68rem] text-white/45 hover:text-lime">
          {pick.gameLabel} ↗
        </Link>
      </div>

      <div className="mt-3 text-[1.05rem] font-semibold leading-tight text-white">{pick.label}</div>
      <div className="mono mt-0.5 text-[0.68rem] text-fog">
        quota europea {fmtOdds(pick.american)} · {pick.provider}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div>
          <div className="label text-[0.55rem]">Probabilità</div>
          <div className="mono text-[0.95rem] font-semibold text-white">{fmtPct(pick.prob, 0)}</div>
        </div>
        <div>
          <div className="label text-[0.55rem]">EV</div>
          <div className="mono text-[0.95rem] font-semibold text-lime">+{(pick.ev * 100).toFixed(1)}%</div>
        </div>
        <div>
          <div className="label text-[0.55rem]">Stake</div>
          <div className="mono text-[0.95rem] font-semibold text-white">{pick.stake > 0 ? `${pick.stake}%` : "—"}</div>
        </div>
      </div>

      {!compact && (
        <>
          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-[0.6rem] text-fog">
              <span>Confidenza</span>
              <span className="mono">{pick.confidence}/100</span>
            </div>
            <Meter value={pick.confidence} tone={pick.rating === "Forte" ? "lime" : "cyan"} />
          </div>
          <p className="mt-3 text-[0.7rem] leading-relaxed text-white/55">{pick.rationale}</p>
        </>
      )}

      <Bet365Button
        href={bet365Url()}
        label={pick.label}
        gameLabel={pick.gameLabel}
        odds={fmtOdds(pick.american)}
        compact={compact}
      />
    </div>
  );
}
