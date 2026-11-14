import Link from "next/link";
import { getPlayerIndex } from "@/lib/player";
import { fmtSalary } from "@/lib/format";
import { PlayerExplorer } from "@/components/player-explorer";
import { Card, Chip, SectionTitle, Stat, TeamLogo } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  const players = await getPlayerIndex();
  const topPaid = players.slice(0, 6);
  const totalPayroll = players.reduce((s, p) => s + (p.salary ?? 0), 0);
  const teams = new Set(players.map((p) => p.teamAbbr)).size;

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Giocatori · NBA 2026-27</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Tutti i giocatori, un solo indice</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Cerca per nome, squadra o ruolo. Salari e anni residui dal roster ufficiale. Apri la scheda per il
            Performance Index, la heat map personale e le giocate.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Giocatori" value={players.length} />
            <Stat label="Squadre" value={teams} />
            <Stat label="Payroll lega" value={fmtSalary(totalPayroll)} tone="lime" />
          </div>
          <Link
            href="/compare?mode=players"
            className="rounded-full border border-lime/25 bg-lime/10 px-3 py-1.5 text-[0.72rem] font-semibold text-lime transition hover:border-lime/40"
          >
            Confronta giocatori →
          </Link>
        </div>
      </div>

      <section className="mt-7">
        <SectionTitle kicker="Top salari" title="I contratti più pesanti della lega" />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {topPaid.map((p) => (
            <Link key={p.id} href={`/player/${p.id}`} className="group">
              <Card className="h-full transition group-hover:border-lime/30" padded={false}>
                <div className="flex items-center gap-2 p-3">
                  <TeamLogo src={p.headshot} alt={p.name} size={34} />
                  <div className="min-w-0">
                    <div className="truncate text-[0.76rem] font-semibold text-white">{p.name}</div>
                    <div className="mono text-[0.58rem] text-fog">
                      {p.teamAbbr} · {p.position ?? "—"}
                    </div>
                  </div>
                </div>
                <div className="border-t border-white/5 px-3 py-2">
                  <div className="mono text-[0.82rem] font-bold text-lime">{fmtSalary(p.salary)}</div>
                  <div className="text-[0.55rem] text-white/30">
                    {p.yearsRemaining ? `${p.yearsRemaining} anni residui` : "scadenza da verificare"}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Database"
          title="Cerca nel roster della lega"
          hint="Filtri immediati su tutti i giocatori presenti nei roster ESPN."
          right={<Chip tone="neutral">{players.length} record</Chip>}
        />
        <Card>
          <PlayerExplorer players={players} />
        </Card>
      </section>

      <div className="mt-6 rounded-xl border border-white/6 bg-white/[0.015] px-4 py-3 text-[0.64rem] leading-relaxed text-white/35">
        I salari sono la rappresentazione ESPN della stagione corrente e possono non includere estensioni firmate di
        recente. Il Performance Index individuale è disponibile nella scheda di ogni giocatore.
      </div>
    </main>
  );
}
