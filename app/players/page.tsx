import Link from "next/link";
import { getPlayerIndex } from "@/lib/player";
import { getStatLeaders } from "@/lib/euroleague";
import { PlayerExplorer } from "@/components/player-explorer";
import { RankList } from "@/components/charts";
import { Card, Chip, SectionTitle, Stat, TeamLogo } from "@/components/ui";

export const revalidate = 60;

export default async function PlayersPage() {
  const [players, scorers, rebounders, passers, blockers, thieves] = await Promise.all([
    getPlayerIndex(),
    getStatLeaders("offensive.avgPoints", 6),
    getStatLeaders("general.avgRebounds", 8),
    getStatLeaders("offensive.avgAssists", 8),
    getStatLeaders("defensive.avgBlocks", 8),
    getStatLeaders("defensive.avgSteals", 8),
  ]);
  const teams = new Set(players.map((p) => p.teamAbbr)).size;
  const topScorer = scorers[0];

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Giocatori · EuroLeague 2026-27</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Tutti i giocatori, un solo indice</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Cerca per nome, squadra o ruolo. Apri la scheda per il Performance Index, le medie stagionali, il game log,
            la heat map personale e gli highlight. Puoi anche mettere due giocatori a confronto.
          </p>
          <Link href="/compare?mode=player" className="btn mt-3 inline-flex text-[0.75rem]">
            Confronta giocatori →
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Giocatori" value={players.length} />
          <Stat label="Squadre" value={teams} />
          <Stat label="Miglior media" value={topScorer ? topScorer.ppg.toFixed(1) : "—"} sub={topScorer?.name} tone="lime" />
        </div>
      </div>

      <section className="mt-7">
        <SectionTitle
          kicker="Top realizzatori"
          title="Chi segna di più nella lega"
          hint="Medie per partita dalla stagione EuroLeague in corso. Clicca un giocatore per la scheda completa."
        />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {scorers.map((p) => (
            <Link key={p.id} href={`/player/${p.id}`} className="group">
              <Card className="h-full transition group-hover:border-lime/30" padded={false}>
                <div className="flex items-center gap-2 p-3">
                  <TeamLogo src={p.headshot} alt={p.name} size={34} />
                  <div className="min-w-0">
                    <div className="truncate text-[0.76rem] font-semibold text-white">{p.name}</div>
                    <div className="mono text-[0.58rem] text-fog">
                      {p.teamAbbr} · {p.gp} gare
                    </div>
                  </div>
                </div>
                <div className="border-t border-white/5 px-3 py-2">
                  <div className="mono text-[0.82rem] font-bold text-lime">{p.ppg.toFixed(1)} ppg</div>
                  <div className="text-[0.55rem] text-white/30">
                    {p.rpg.toFixed(1)} reb · {p.apg.toFixed(1)} ast
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Leaderboard"
          title="Le classifiche statistiche"
          hint="Top 8 per categoria, medie per partita dalla stagione in corso. Clicca un nome per la scheda con grafici e heat map."
          right={<Chip tone="neutral">8 per categoria</Chip>}
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[
            { title: "Punti", unit: "ppg", rows: scorers, pick: (p: (typeof scorers)[number]) => p.ppg },
            { title: "Rimbalzi", unit: "rpg", rows: rebounders, pick: (p: (typeof scorers)[number]) => p.rpg },
            { title: "Assist", unit: "apg", rows: passers, pick: (p: (typeof scorers)[number]) => p.apg },
            { title: "Stoppate", unit: "bpg", rows: blockers, pick: (p: (typeof scorers)[number]) => p.bpg },
            { title: "Rubate", unit: "spg", rows: thieves, pick: (p: (typeof scorers)[number]) => p.spg },
          ].map((cat, index) => (
            <Card key={cat.title}>
              <div className="flex items-center justify-between">
                <div className="label">{cat.title}</div>
                <span className="mono text-[0.52rem] text-white/25">{cat.unit}</span>
              </div>
              <RankList
                items={cat.rows.map((p) => ({
                  label: p.name,
                  sub: p.teamAbbr,
                  value: cat.pick(p),
                  href: `/player/${p.id}`,
                }))}
                unit={cat.unit}
                color={index === 0 ? "#ff7a18" : "#f6f4f1"}
              />
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle
          kicker="Database"
          title="Cerca nel roster della lega"
          hint="Filtri immediati su tutti i giocatori presenti nei roster EuroLeague."
          right={<Chip tone="neutral">{players.length} record</Chip>}
        />
        <Card>
          <PlayerExplorer players={players} />
        </Card>
      </section>

      <div className="mt-6 rounded-xl border border-white/6 bg-white/[0.015] px-4 py-3 text-[0.64rem] leading-relaxed text-white/35">
        I roster arrivano dal registro persone ufficiale della lega. EuroLeague non pubblica i salari: il sito non
        riporta compensi non verificati. Il Performance Index individuale è disponibile nella scheda di ogni giocatore.
      </div>
    </main>
  );
}
