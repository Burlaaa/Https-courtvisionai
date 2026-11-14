import Link from "next/link";
import type { Highlight } from "@/nba/lib/highlights";
import { HIGHLIGHT_LABEL } from "@/nba/lib/highlights";
import { Chip, Empty } from "./ui";

const KIND_TONE = {
  clutch: "rose",
  andone: "amber",
  dunk: "lime",
  block: "violet",
  steal: "cyan",
  three: "cyan",
  score: "neutral",
} as const;

const periodLabel = (p: number) => (p <= 4 ? `Q${p}` : `OT${p - 4}`);

export function HighlightsFeed({
  items,
  showTeam = false,
  gameId,
  emptyTitle = "Nessun highlight disponibile",
}: {
  items: Highlight[];
  showTeam?: boolean;
  gameId?: string;
  emptyTitle?: string;
}) {
  if (!items.length) return <Empty title={emptyTitle} hint="Servono azioni dal play-by-play di una partita conclusa." />;

  return (
    <div className="divide-y divide-white/5">
      {items.map((h, i) => (
        <div key={`${h.id}-${i}`} className="flex items-start gap-3 py-2.5">
          <div className="mono w-12 shrink-0 pt-0.5 text-right">
            <div className="text-[0.66rem] font-semibold text-white/75">{h.clock}</div>
            <div className="text-[0.55rem] text-white/30">{periodLabel(h.period)}</div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Chip tone={KIND_TONE[h.kind]}>{HIGHLIGHT_LABEL[h.kind]}</Chip>
              {showTeam && h.teamAbbr && <span className="mono text-[0.58rem] text-fog">{h.teamAbbr}</span>}
              <span className="mono text-[0.55rem] text-white/25">{h.score}</span>
            </div>
            <div className="mt-1 text-[0.74rem] leading-snug text-white/75">{h.text}</div>
          </div>
          {gameId && (
            <Link
              href={`/nba/game/${gameId}`}
              className="shrink-0 self-center text-[0.55rem] text-white/25 transition hover:text-lime"
            >
              ↗
            </Link>
          )}
        </div>
      ))}
    </div>
  );
}
