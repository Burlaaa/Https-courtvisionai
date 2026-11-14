import type { GameAnalysis, SlateAnalysis } from "./game";
import type { ContractYear, Injury, NewsItem, PlayerContract, StatLeader } from "./euroleague";
import type { LeagueTable } from "./league";
import type { PlayerProfile } from "./player";
import type { TeamDossier } from "./team";
import type { RecentGame } from "./analytics";
import type { QuestionPlan } from "./analyst-intent";
import type { StatMuseEvidence } from "./statmuse";
import { aggregateShots, ZONE_LABEL } from "./analytics";
import { leaders } from "./league";
import { fmtOdds, fmtPct, fmtSigned, fmtSalary, fmtDate } from "./format";

export interface AnalystContext {
  slate?: SlateAnalysis | null;
  game?: GameAnalysis | null;
  injuries?: Injury[];
  news?: NewsItem[];
  league?: LeagueTable | null;
  team?: TeamDossier | null;
  team2?: TeamDossier | null;
  player?: PlayerProfile | null;
  player2?: PlayerProfile | null;
  playerContract?: PlayerContract | null;
  playerGames?: RecentGame[];
  leaders?: StatLeader[];
  leaderMetric?: string;
  plan?: QuestionPlan;
  statmuse?: StatMuseEvidence | null;
}

export interface Verdict {
  headline: string;
  sub: string;
  tone: "lime" | "cyan" | "amber";
  bullets: string[];
}

/* --------------------------------------------------------------- verdict --- */

export function buildVerdict(a: GameAnalysis): Verdict {
  const p = a.projection;
  const best = a.bestPick;
  const fav = p.margin >= 0 ? a.game.home : a.game.away;
  const dog = p.margin >= 0 ? a.game.away : a.game.home;

  const fairOdds = (1 / Math.max(0.001, p.homeProb >= 0.5 ? p.homeProb : 1 - p.homeProb)).toFixed(2);
  const headline = best
    ? `Valore su ${best.label}`
    : `${fav.shortName} favorita di ${Math.abs(p.margin).toFixed(1)}`;

  const sub = best
    ? `EV ${fmtSigned(best.ev * 100, 1)}% · probabilità modello ${fmtPct(best.prob, 0)} contro ${fmtPct(best.implied, 0)} implicita · stake suggerita ${best.stake}% del bankroll`
    : `Probabilità ${fmtPct(p.homeProb, 0)} per ${a.game.home.shortName} e ${fmtPct(p.awayProb, 0)} per ${dog.shortName}; quota equa della favorita ${fairOdds}. Le quote del book non sono disponibili nel feed EuroLeague.`;

  const bullets: string[] = [];

  bullets.push(
    `Proiezione ${a.game.home.abbr} ${p.homePts.toFixed(0)} – ${p.awayPts.toFixed(0)} ${a.game.away.abbr} su ${p.pace} possessi stimati, margine ${fmtSigned(p.margin)} per i padroni di casa.`,
  );
  bullets.push(
    `Simulazione: ${a.simulation.iterations.toLocaleString("it-IT")} partite, ${a.game.home.shortName} ${fmtPct(a.simulation.homeWinProb, 0)}; margine centrale ${fmtSigned(a.simulation.medianMargin)} con intervallo 90% ${fmtSigned(a.simulation.p5Margin)} / ${fmtSigned(a.simulation.p95Margin)}.`,
  );

  if (typeof p.espnHomeProb === "number") {
    bullets.push(
      `Il modello proprietario assegna ${fmtPct(p.modelHomeProb, 0)} a ${a.game.home.shortName}, il matchup predictor EuroLeague ${fmtPct(p.espnHomeProb, 0)}: la sintesi usata per il mercato è ${fmtPct(p.homeProb, 0)}.`,
    );
  } else {
    bullets.push(
      `Probabilità vittoria interna ${fmtPct(p.homeProb, 0)} (${a.game.home.shortName} ${a.home.offRtg.toFixed(1)} ORtg, ${a.away.offRtg.toFixed(1)} ORtg ospite).`,
    );
  }

  const h = a.tactical.home;
  const w = a.tactical.away;
  bullets.push(
    `Chiave tattica: ${Math.abs(h.pace - w.pace) < 0.5 ? "ritmo praticamente identico" : `${a.game.home.abbr} ${h.pace > w.pace ? "vuole alzare il ritmo" : "vuole rallentare"}`} (${h.pace.toFixed(1)} vs ${w.pace.toFixed(1)} possessi) e ${Math.abs(h.threeVolume - w.threeVolume) < 0.01 ? "volumi da 3 simili" : `${h.threeVolume > w.threeVolume ? "spinge di più dall'arco" : "attacca più dentro l'area"}`} (${fmtPct(h.threeVolume, 0)} vs ${fmtPct(w.threeVolume, 0)} di tiri da 3).`,
  );

  const outs = [...p.injuryHome.out, ...p.injuryAway.out];
  if (outs.length) {
    bullets.push(
      `Infermeria: ${outs.length} giocatori fuori o in dubbio (${outs
        .slice(0, 3)
        .map((o) => o.name)
        .join(", ")}${outs.length > 3 ? "…" : ""}). Aggiustamento applicato dal modello: ${fmtSigned(-(p.injuryHome.adj * 0.5), 1)} punti per ${a.game.home.abbr}, ${fmtSigned(-(p.injuryAway.adj * 0.5), 1)} per ${a.game.away.abbr}.`,
    );
  } else {
    bullets.push("EuroLeague non pubblica un report infortuni strutturato: nessuna correzione applicata e nessun assente inventato.");
  }

  bullets.push(
    `Mercato: ${a.primary ? `${a.primary.provider}, linea ${a.primary.homeSpread ?? "n/d"} e totale ${a.primary.total ?? "n/d"}` : "quote book non disponibili"}. ${dog.shortName} parte sfavorita di ${Math.abs(p.margin).toFixed(1)} punti secondo il modello; quota equa del modello ${fairOdds} sulla favorita.`,
  );

  return { headline, sub, tone: best ? (best.rating === "Forte" ? "lime" : "cyan") : "lime", bullets };
}

/* ------------------------------------------------------------- questions --- */

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

function findGame(_q: string, ctx: AnalystContext): GameAnalysis | null {
  return ctx.game ?? null;
}

function gameFromSlate(q: string, ctx: AnalystContext) {
  if (!ctx.slate) return null;
  const qn = ` ${q.replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim()} `;
  return (
    ctx.slate.games.find((g) => {
      const names = [g.home.name, g.away.name, g.home.shortName, g.away.shortName];
      return names.some((n) => {
        const needle = n?.toLowerCase().trim();
        if (!needle || needle.length < 4) return false;
        return qn.includes(` ${needle} `);
      });
    }) ?? null
  );
}

const line = (s: string) => `• ${s}`;

export function answerLocally(questionRaw: string, ctx: AnalystContext): string {
  const q = questionRaw.toLowerCase().trim();

  if (ctx.player) return answerPlayer(q, ctx.player, ctx);
  if (ctx.team && ctx.team2) return answerCompare(q, ctx.team, ctx.team2);
  if (ctx.team && !ctx.game) return answerTeam(q, ctx.team, ctx);
  if (ctx.leaders?.length) return answerLeaders(q, ctx.leaders, ctx.leaderMetric);
  if (!ctx.game && ctx.league) {
    const leagueAnswer = answerLeague(q, ctx.league);
    if (leagueAnswer) return leagueAnswer;
  }

  const game = findGame(q, ctx);
  const slateGame = game ? null : gameFromSlate(q, ctx);
  const out: string[] = [];

  /* ---- single game, deep dive ---- */
  if (game) {
    const a = game;
    const p = a.projection;

    if (has(q, "infortun", "injured", "out", "salta", "disponibil")) {
      out.push(`INFORTUNI · ${a.game.away.shortName} @ ${a.game.home.shortName}`);
      for (const side of [
        { team: a.game.home, list: a.injuries.filter((i) => i.teamId === a.game.home.id) },
        { team: a.game.away, list: a.injuries.filter((i) => i.teamId === a.game.away.id) },
      ]) {
        out.push("");
        out.push(`${side.team.shortName} (${side.list.length})`);
        if (!side.list.length) out.push("• Nessun giocatore segnalato nell'injury report EuroLeague.");
        for (const inj of side.list) {
          const share = (inj as Injury & { recentShare?: number }).recentShare ?? 0;
          out.push(
            line(
              `${inj.name}${inj.position ? ` (${inj.position})` : ""} — ${inj.status}${share > 0 ? ` · ${(share * 100).toFixed(0)}% dei punti nell'ultima partita` : ""}`,
            ),
          );
        }
      }
      out.push("");
      out.push(
        `Impatto stimato sul modello: ${fmtSigned(-(p.injuryHome.adj * 0.5), 1)} punti per ${a.game.home.abbr}, ${fmtSigned(-(p.injuryAway.adj * 0.5), 1)} per ${a.game.away.abbr}. È un aggiustamento euristico: nessuna sostituzione è modellata individualmente.`,
      );
      return out.join("\n");
    }

    if (has(q, "contratt", "salar", "stipend", "mercato", "payroll", "scadenza")) {
      out.push(`CONTRATTI · ${a.game.away.shortName} @ ${a.game.home.shortName}`);
      out.push("");
      for (const c of a.contracts) {
        out.push(
          line(
            `${c.name} (${c.teamAbbr}, ${c.position ?? "—"}) — ${fmtSalary(c.salary)}${c.yearsRemaining ? `, ${c.yearsRemaining} ann${c.yearsRemaining === 1 ? "o" : "i"} residuo${c.yearsRemaining === 1 ? "" : "i"}` : ""}${c.optionType === 1 ? " · player option" : c.optionType === 2 ? " · team option" : ""}`,
          ),
        );
      }
      out.push("");
      out.push(
        "I dati contrattuali arrivano dal roster EuroLeague (stagione corrente) e includono opzioni e trade kicker quando presenti.",
      );
      return out.join("\n");
    }

    if (has(q, "heat", "mappa", "tiri", "tiro", "zone", "pitturato", "arco", "3 punti", "tre punti")) {
      out.push(`PROFILO DEI TIRI · campione: ultima partita di ciascuna squadra`);
      out.push("");
      for (const side of [
        { team: a.game.home, recent: a.homeRecent },
        { team: a.game.away, recent: a.awayRecent },
      ]) {
        out.push(`${side.team.shortName}${side.recent ? ` — ${side.recent.teamScore}-${side.recent.oppScore} vs ${side.recent.opponent?.abbr ?? "—"}` : ""}`);
        if (!side.recent || !side.recent.pbp.shots.length) {
          out.push("• Nessun dato di tiro disponibile.");
          out.push("");
          continue;
        }
        for (const z of side.recent.pbp.zones.slice(0, 4)) {
          out.push(
            line(
              `${z.zone.toUpperCase()} — ${z.makes}/${z.attempts} (${fmtPct(z.fgPct, 0)}), ${(z.share * 100).toFixed(0)}% del volume, eFG ${(z.efg * 100).toFixed(0)}`,
            ),
          );
        }
        out.push("");
      }
      out.push(
        "Le zone sono ricostruite dalle coordinate reali dei tiri nel play-by-play e calibrate sulla geometria del campo EuroLeague (arco 23,75 ft, angoli a 22 ft).",
      );
      return out.join("\n");
    }

    if (has(q, "schemi", "tattic", "stile", "gioco", "identità", "transizion", "ritmo", "iso")) {
      out.push(`STILE DI GIOCO · ${a.game.away.abbr} @ ${a.game.home.abbr}`);
      out.push("");
      out.push(`${a.game.home.shortName}`);
      out.push(a.tactical.home.identity);
      out.push("");
      out.push(`${a.game.away.shortName}`);
      out.push(a.tactical.away.identity);
      out.push("");
      out.push("Confronto diretto");
      for (const row of a.tactical.home.rows) {
        const other = a.tactical.away.rows.find((r) => r.key === row.key);
        out.push(line(`${row.label}: ${a.game.home.abbr} ${row.value} vs ${a.game.away.abbr} ${other?.value ?? "—"}`));
      }
      return out.join("\n");
    }

    if (has(q, "quote", "mercato", "spread", "over", "under", "bet", "scommess", "consigl", "gioc", "value", "linea")) {
      out.push(`MERCATO · ${a.game.away.abbr} @ ${a.game.home.abbr}`);
      out.push("");
      out.push(
        `Modello: ${a.game.home.abbr} ${p.homePts.toFixed(1)} – ${p.awayPts.toFixed(1)} ${a.game.away.abbr} · margine ${fmtSigned(p.margin)} · totale ${p.total.toFixed(1)} · vittoria interna ${fmtPct(p.homeProb, 0)}.`,
      );
      if (a.primary) {
        out.push(
          `Mercato (${a.primary.provider}): ${a.primary.homeSpread !== undefined ? `spread ${a.primary.homeSpread}` : "spread n/d"}, totale ${a.primary.total ?? "n/d"}.`,
        );
      }
      out.push("");
      if (!a.picks.length) {
        out.push("• Nessun lato offre un EV sufficiente: il mercato è più preciso del modello su questa partita. Astieniti.");
      } else {
        out.push("Migliori opportunità ordinate per valore atteso:");
        for (const pick of a.picks.slice(0, 4)) {
          out.push(
            line(
              `${pick.label} @ ${fmtOdds(pick.american)} — probabilità ${fmtPct(pick.prob, 1)}, EV ${fmtSigned(pick.ev * 100, 1)}%, stake ${pick.stake}%, confidenza ${pick.confidence}/100`,
            ),
          );
        }
        out.push("");
        out.push(
          `Nota: gli EV sono calcolati con il no-vig (margine del book rimosso). Con un bankroll di 100 unità, la puntata suggerita va da ${(a.picks[0]?.stake ?? 0).toFixed(1)} a ${(a.picks[0]?.stake ?? 0).toFixed(1)} unità sul primo pick.`,
        );
      }
      return out.join("\n");
    }

    /* default: full game picture */
    out.push(`ANALISI · ${a.game.away.shortName} @ ${a.game.home.shortName}`);
    out.push("");
    out.push(buildVerdict(a).headline);
    out.push("");
    for (const b of buildVerdict(a).bullets) out.push(line(b));
    out.push("");
    out.push(a.tactical.home.identity);
    out.push(a.tactical.away.identity);
    return out.join("\n");
  }

  /* ---- slate-level questions ---- */
  if (has(q, "infortun")) {
    const list = (ctx.injuries ?? []).filter((i) => /out|doubtful|questionable|day-to-day/i.test(i.status));
    out.push("INFORTUNI RILEVANTI IN LEGA");
    out.push("");
    for (const i of list.slice(0, 12)) {
      out.push(line(`${i.name} (${i.teamAbbr}, ${i.position ?? "—"}) — ${i.status}${i.comment ? `: ${i.comment}` : ""}`));
    }
    if (!list.length) out.push("Nessun giocatore segnalato out o in dubbio.");
    return out.join("\n");
  }

  if (has(q, "bet", "scommess", "consigl", "gioc", "value", "quote", "migliori")) {
    const picks = ctx.slate?.picks ?? [];
    out.push("VALUE BOARD · migliori opportunità della giornata");
    out.push("");
    if (!picks.length) {
      out.push("• Nessuna linea offre un EV positivo sufficiente. Il mercato è allineato o i dati non coprono la giornata.");
      return out.join("\n");
    }
    for (const pick of picks.slice(0, 6)) {
      out.push(
        line(
          `${pick.gameLabel} · ${pick.label} @ ${fmtOdds(pick.american)} — EV ${fmtSigned(pick.ev * 100, 1)}%, probabilità ${fmtPct(pick.prob, 0)}, stake ${pick.stake}%, ${pick.rating.toLowerCase()}`,
        ),
      );
    }
    out.push("");
    out.push(
      "Regola d'oro: se l'EV è sotto il 2% il modello non ha un vantaggio reale sulla linea. Meglio non giocare che forzare.",
    );
    return out.join("\n");
  }

  if (has(q, "contratt", "salar", "payroll")) {
    out.push("Per i contratti serve una partita o un giocatore specifico: apri la scheda partita e trovi la sezione contratti, oppure cerca il nome del giocatore.");
    return out.join("\n");
  }

  if (slateGame) {
    out.push(`${slateGame.away.shortName} @ ${slateGame.home.shortName}`);
    out.push("");
    const proj = ctx.slate?.projections[slateGame.id];
    if (proj) {
      out.push(
        line(`Proiezione ${slateGame.home.abbr} ${proj.homePts.toFixed(1)} – ${proj.awayPts.toFixed(1)} ${slateGame.away.abbr}, vittoria interna ${fmtPct(proj.homeProb, 0)}.`),
      );
    }
    const picks = (ctx.slate?.picks ?? []).filter((p) => p.gameId === slateGame.id);
    if (picks.length) out.push(line(`Miglior valore: ${picks[0].label} @ ${fmtOdds(picks[0].american)}, EV ${fmtSigned(picks[0].ev * 100, 1)}%.`));
    out.push("");
    out.push("Apri la scheda partita per heat map, schemi, infortuni e contratti.");
    return out.join("\n");
  }

  /* ---- generic ---- */
  out.push("Posso analizzare la giornata EuroLeague con dati reali: proiezioni, quote, infortuni, tiri, schemi e contratti.");
  out.push("");
  if (ctx.slate?.games.length) {
    out.push(`Giornata con ${ctx.slate.games.length} partite. Le partite disponibili:`);
    for (const g of ctx.slate.games.slice(0, 8)) {
      out.push(line(`${g.away.abbr} @ ${g.home.abbr} — ${g.status.state === "pre" ? "palla a due" : "in corso/finita"}`));
    }
    out.push("");
    out.push("Prova: “Qual è la migliore bet di oggi?”, “Infortuni nei Lakers”, “Mostrami la heat map di Boston”.");
  } else {
    out.push("Nessuna partita in programma nel feed: riprova più tardi.");
  }
  return out.join("\n");
}

const LEADER_METRICS: Record<
  string,
  { label: string; short: string; pick: (l: StatLeader) => number }
> = {
  "offensive.avgPoints": { label: "punti per partita", short: "PPG", pick: (l) => l.ppg },
  "general.avgRebounds": { label: "rimbalzi per partita", short: "RPG", pick: (l) => l.rpg },
  "offensive.avgAssists": { label: "assist per partita", short: "APG", pick: (l) => l.apg },
  "defensive.avgSteals": { label: "rubate per partita", short: "SPG", pick: (l) => l.spg },
  "defensive.avgBlocks": { label: "stoppate per partita", short: "BPG", pick: (l) => l.bpg },
};

function answerLeaders(_q: string, leaders: StatLeader[], metric?: string): string {
  const m = LEADER_METRICS[metric ?? "offensive.avgPoints"] ?? LEADER_METRICS["offensive.avgPoints"];
  const out: string[] = [`MIGLIORI GIOCATORI · ${m.label}`, ""];

  const isPoints = (metric ?? "offensive.avgPoints") === "offensive.avgPoints";

  leaders.slice(0, 10).forEach((l, i) => {
    const stats = isPoints
      ? `${l.ppg.toFixed(1)} PTS · ${l.rpg.toFixed(1)} REB · ${l.apg.toFixed(1)} AST`
      : `${m.pick(l).toFixed(1)} ${m.short} · ${l.ppg.toFixed(1)} PTS · ${l.rpg.toFixed(1)} REB · ${l.apg.toFixed(1)} AST`;
    out.push(`${i + 1}. ${l.name}${l.teamAbbr ? ` (${l.teamAbbr})` : ""} — ${stats} in ${l.gp} partite`);
  });

  const leader = leaders[0];
  if (leader) {
    out.push("");
    out.push(
      `Primo posto: ${leader.name} con ${m.pick(leader).toFixed(1)} ${m.short}. Classifica filtrata sui giocatori qualificati per minuti e partite giocate.`,
    );
  }
  out.push("Puoi chiedermi la stessa classifica per assist, rimbalzi, rubate o stoppate.");
  return out.join("\n");
}

/* ------------------------------------------------------------- players ---- */

function answerPlayer(q: string, p: PlayerProfile, ctx: AnalystContext): string {
  const out: string[] = [];
  const s = p.season;
  out.push(`GIOCATORE · ${p.name}${p.teamAbbr ? ` — ${p.teamAbbr}` : ""}`);
  out.push("");

  if (has(q, "contratt", "salar", "stipend", "scadenza", "opzione")) {
    const c = ctx.playerContract;
    if (!c?.years.length) {
      out.push("Contratto non disponibile nel feed EuroLeague per questo giocatore.");
    } else {
      out.push(`Valore residuo: ${fmtSalary(c.totalRemaining)} su ${c.years.length} stagioni.`);
      out.push("");
      for (const y of c.years as ContractYear[]) {
        const isCurrent = c.current?.season === y.season;
        out.push(
          `• ${y.season}: ${fmtSalary(y.salary)}${isCurrent ? " (stagione corrente)" : ""}${
            y.optionType === 1 ? " · player option" : y.optionType === 2 ? " · team option" : ""
          }${y.tradeKicker ? " · trade kicker" : ""}`,
        );
      }
    }
    return out.join("\n");
  }

  if (has(q, "heat", "heatmap", "mappa", "tiri", "tiro", "zone", "pitturato", "arco")) {
    const games = ctx.playerGames ?? [];
    const agg = aggregateShots(games, p.id);
    if (agg.attempts < 3) {
      out.push(`Campione insufficiente: ${agg.attempts} tiri registrati nelle ultime ${games.length} partite della squadra.`);
    } else {
      out.push(
        `Campione: ${agg.attempts} tiri in ${games.length} partite, ${agg.makes} canestri, ${agg.threeMakes}/${agg.threeAttempts} da 3 punti.`,
      );
      out.push("");
      for (const z of agg.zones.slice(0, 5)) {
        out.push(
          `• ${ZONE_LABEL[z.zone]}: ${z.makes}/${z.attempts} (${fmtPct(z.fgPct, 0)}), ${(z.share * 100).toFixed(0)}% del volume, eFG ${(z.efg * 100).toFixed(0)}`,
        );
      }
      const best = [...agg.zones].sort((a, b) => b.efg - a.efg)[0];
      if (best) out.push("");
      if (best) out.push(`Zona più efficiente: ${ZONE_LABEL[best.zone]} (eFG ${(best.efg * 100).toFixed(0)}).`);
    }
    return out.join("\n");
  }

  if (has(q, "highlight", "giocate", "clutch", "dunk", "stoppat", "rubat")) {
    const items = (ctx.playerGames ?? [])
      .flatMap((g) => g.highlights)
      .filter((h) => h.athleteId === p.id)
      .slice(0, 6);
    if (!items.length) {
      out.push("Nessun highlight registrato per questo giocatore nelle ultime partite.");
    } else {
      for (const h of items) out.push(`• Q${h.period} ${h.clock} — ${h.text} (${h.score})`);
    }
    return out.join("\n");
  }

  if (has(q, "infortun", "disponibil", "salta") || /\bout\b/.test(q)) {
    const inj = (ctx.injuries ?? []).find((i) => i.athleteId === p.id);
    out.push(
      inj
        ? `${p.name} è segnalato come ${inj.status}${inj.comment ? `: ${inj.comment}` : ""}.`
        : `${p.name} non compare nel report infortuni EuroLeague.`,
    );
    return out.join("\n");
  }

  out.push(`Performance Index: ${p.pi ?? "—"}/100.`);
  if (s) {
    out.push(
      `Medie: ${s.pts.toFixed(1)} punti, ${s.reb.toFixed(1)} rimbalzi, ${s.ast.toFixed(1)} assist, ${s.stl.toFixed(1)} rubate, ${s.blk.toFixed(1)} stoppate in ${s.gp} partite (${s.min.toFixed(1)}').`,
    );
    out.push(`Tiro: FG ${s.fgPct.toFixed(1)}% · 3P ${s.tpPct.toFixed(1)}% · FT ${s.ftPct.toFixed(1)}%.`);
  }
  const log = p.games.slice(0, 5);
  if (log.length) {
    out.push("");
    out.push("Ultime partite:");
    for (const g of log) {
      const when = g.opponent ? `vs ${g.opponent}` : g.date ? fmtDate(g.date) : "Gara";
      out.push(
        `• ${when}${g.result ? ` (${g.result})` : ""}: ${g.pts} punti, ${g.reb} rimbalzi, ${g.ast} assist (impatto ${g.impact})`,
      );
    }
  }
  if (ctx.playerContract?.current?.salary) {
    out.push("");
    out.push(
      `Contratto: ${fmtSalary(ctx.playerContract.current.salary)} questa stagione, ${ctx.playerContract.current.yearsRemaining} anni residui.`,
    );
  }
  return out.join("\n");
}

/* ---------------------------------------------------------------- teams --- */

function teamLine(t: TeamDossier): string {
  const m = t.metrics;
  if (!m) return `${t.ref.name}: dati stagionali non disponibili.`;
  return `${t.ref.name}: ${m.season.wins}-${m.season.losses}, PI ${t.pi ?? "—"}, Net ${fmtSigned(m.netRtg)}, ORtg ${m.offRtg.toFixed(1)}, DRtg ${m.defRtg.toFixed(1)}, ritmo ${m.pace.toFixed(1)}.`;
}

function answerTeam(q: string, t: TeamDossier, ctx: AnalystContext): string {
  const out: string[] = [];
  const m = t.metrics;
  out.push(`SQUADRA · ${t.ref.name}`);
  out.push("");

  if (has(q, "contratt", "salar", "stipend", "payroll", "monte ingaggi")) {
    if (!t.payroll.count) {
      out.push("Dati contrattuali non disponibili per questa squadra.");
    } else {
      out.push(`Monte ingaggi: ${fmtSalary(t.payroll.total)} su ${t.payroll.count} contratti.`);
      if (t.payroll.top) out.push(`Top salario: ${t.payroll.top.name} (${fmtSalary(t.payroll.top.salary)}).`);
      out.push("");
      for (const p of t.roster.slice(0, 6)) {
        out.push(`• ${p.name}: ${fmtSalary(p.salary)}${p.yearsRemaining ? `, ${p.yearsRemaining} anni` : ""}`);
      }
    }
    return out.join("\n");
  }

  if (has(q, "roster", "giocatori", "chi gioca", "più forte", "migliori")) {
    if (!t.roster.length) out.push("Roster non caricato per questa domanda.");
    else {
      out.push("Giocatori per Performance Index:");
      out.push("");
      for (const p of t.roster.slice(0, 8)) {
        out.push(
          `• ${p.name} (${p.position ?? "—"}): PI ${p.pi ?? "—"}, ${p.season?.pts.toFixed(1) ?? "—"} punti, ${p.season?.reb.toFixed(1) ?? "—"} rimbalzi`,
        );
      }
    }
    return out.join("\n");
  }

  if (has(q, "heat", "heatmap", "mappa", "tiri", "tiro", "zone")) {
    const agg = aggregateShots(t.recent);
    if (agg.attempts < 10) out.push("Campione di tiri insufficiente per questa squadra.");
    else {
      out.push(`Campione: ${agg.attempts} tiri in ${agg.games} partite (${agg.threeMakes}/${agg.threeAttempts} da 3).`);
      out.push("");
      for (const z of agg.zones.slice(0, 5)) {
        out.push(
          `• ${ZONE_LABEL[z.zone]}: ${z.makes}/${z.attempts} (${fmtPct(z.fgPct, 0)}), ${(z.share * 100).toFixed(0)}% del volume`,
        );
      }
    }
    return out.join("\n");
  }

  if (has(q, "highlight", "giocate", "clutch", "dunk")) {
    const items = t.recent.flatMap((g) => g.highlights).slice(0, 7);
    if (!items.length) out.push("Nessun highlight disponibile.");
    else for (const h of items) out.push(`• Q${h.period} ${h.clock} — ${h.text} (${h.score})`);
    return out.join("\n");
  }

  if (has(q, "infortun", "disponibil", "manca")) {
    if (!t.injuries.length) out.push("Nessun giocatore nel report infortuni EuroLeague.");
    else for (const i of t.injuries) out.push(`• ${i.name} (${i.position ?? "—"}) — ${i.status}`);
    return out.join("\n");
  }

  if (has(q, "risultat", "forma", "ultime", "andamento", "streak")) {
    if (!t.results.length) out.push("Nessun risultato disponibile.");
    else {
      out.push(`Ultime ${t.results.length} partite:`);
      for (const r of t.results) {
        out.push(
          `• ${r.won ? "V" : "P"} ${r.isHome ? "vs" : "@"} ${r.opponent.abbr} ${r.teamScore}-${r.oppScore} (${fmtDate(r.date)})`,
        );
      }
    }
    return out.join("\n");
  }

  if (m) {
    out.push(teamLine(t));
    out.push(
      `Tiro: eFG ${fmtPct(m.efg, 1)}, ${fmtPct(m.threeRate, 0)} dei tiri da 3, FT rate ${fmtPct(m.ftRate, 1)}, AST/TO ${m.astTo.toFixed(2)}.`,
    );
    out.push(
      `Identità: ${m.pace >= 101 ? "corre" : m.pace <= 95 ? "rallenta il ritmo" : "ritmo medio"}, ${
        m.threeRate >= 0.4 ? "molto perimetrale" : "selezione più interna"
      }, ${m.tovPct <= 0.13 ? "attenta con la palla" : "qualche palla persa di troppo"}.`,
    );
    if (t.rankings) {
      out.push(
        `Rank di lega: attacco #${t.rankings.offRtg.rank}, difesa #${t.rankings.defRtg.rank}, eFG #${t.rankings.efg.rank}, ritmo #${t.rankings.pace.rank}.`,
      );
    }
  }
  if (t.luck) {
    out.push(
      `Fortuna: ${fmtSigned(t.luck.delta)} vittorie rispetto alle attese (${t.luck.expectedWins.toFixed(1)} su ${m?.gp ?? 0} partite).`,
    );
  }
  if (t.next) {
    out.push(`Prossima partita: ${t.next.isHome ? "vs" : "@"} ${t.next.opponent.abbr} il ${fmtDate(t.next.date)}.`);
  }
  if (t.injuries.length) {
    out.push(`Infermeria: ${t.injuries.slice(0, 5).map((i) => `${i.name} (${i.status})`).join(", ")}.`);
  }
  return out.join("\n");
}

function answerCompare(_q: string, a: TeamDossier, b: TeamDossier): string {
  const out: string[] = [];
  out.push(`CONFRONTO · ${a.ref.shortName} vs ${b.ref.shortName}`);
  out.push("");
  const row = (label: string, x: string, y: string) => out.push(`${label}: ${a.ref.abbr} ${x} — ${b.ref.abbr} ${y}`);
  const ma = a.metrics;
  const mb = b.metrics;
  if (ma && mb) {
    row("Record", `${ma.season.wins}-${ma.season.losses}`, `${mb.season.wins}-${mb.season.losses}`);
    row("Performance Index", `${a.pi ?? "—"}`, `${b.pi ?? "—"}`);
    row("Net rating", fmtSigned(ma.netRtg), fmtSigned(mb.netRtg));
    row("Offensive rating", ma.offRtg.toFixed(1), mb.offRtg.toFixed(1));
    row("Defensive rating", ma.defRtg.toFixed(1), mb.defRtg.toFixed(1));
    row("Ritmo", ma.pace.toFixed(1), mb.pace.toFixed(1));
    row("eFG%", fmtPct(ma.efg, 1), fmtPct(mb.efg, 1));
    row("Volume da 3", fmtPct(ma.threeRate, 0), fmtPct(mb.threeRate, 0));
    row("Palle perse", fmtPct(ma.tovPct, 1), fmtPct(mb.tovPct, 1));
  }
  if (a.luck && b.luck) row("Fortuna", fmtSigned(a.luck.delta), fmtSigned(b.luck.delta));
  out.push("");
  if (ma && mb) {
    const edge = ma.netRtg - mb.netRtg;
    out.push(
      `Verdetto: ${Math.abs(edge) < 1 ? "squadre quasi equivalenti per efficienza" : `${edge > 0 ? a.ref.shortName : b.ref.shortName} ha ${Math.abs(edge).toFixed(1)} punti di Net Rating in più`}.`,
    );
    out.push(
      `Stile: ${a.ref.abbr} gioca a ${ma.pace.toFixed(1)} possessi con ${fmtPct(ma.threeRate, 0)} di tiri da 3; ${b.ref.abbr} a ${mb.pace.toFixed(1)} con ${fmtPct(mb.threeRate, 0)}.`,
    );
  }
  return out.join("\n");
}

/* --------------------------------------------------------------- league --- */

function answerLeague(q: string, table: LeagueTable): string | null {
  const out: string[] = [];
  const list = (rows: { name: string; abbr: string; value: number }[], fmt: (n: number) => string) =>
    rows.map((r, i) => `${i + 1}. ${r.abbr} — ${fmt(r.value)}`).join("\n");

  if (has(q, "luck", "fortuna", "sfortun", "record")) {
    const sorted = [...table.teams].sort((a, b) => (table.luck[b.team.id]?.delta ?? 0) - (table.luck[a.team.id]?.delta ?? 0));
    out.push("FORTUNA · vittorie reali meno vittorie attese");
    out.push("");
    for (const t of sorted.slice(0, 5)) {
      out.push(`• ${t.team.abbr}: ${fmtSigned(table.luck[t.team.id]?.delta ?? 0)} (${t.season.wins}W su ${table.luck[t.team.id]?.expectedWins.toFixed(1)} attese)`);
    }
    out.push("");
    out.push("Le più sfortunate:");
    for (const t of sorted.slice(-3).reverse()) {
      out.push(`• ${t.team.abbr}: ${fmtSigned(table.luck[t.team.id]?.delta ?? 0)}`);
    }
    return out.join("\n");
  }

  if (has(q, "difesa", "difensiv")) {
    out.push("MIGLIORI DIFESE · punti concessi per 100 possessi");
    out.push("");
    out.push(list(leaders(table, (m) => m.defRtg, { direction: "asc", limit: 8 }), (n) => n.toFixed(1)));
    return out.join("\n");
  }

  if (has(q, "attacco", "offensiv")) {
    out.push("MIGLIORI ATTACCHI · punti per 100 possessi");
    out.push("");
    out.push(list(leaders(table, (m) => m.offRtg, { limit: 8 }), (n) => n.toFixed(1)));
    return out.join("\n");
  }

  if (has(q, "ritmo", "pace", "corrono")) {
    out.push("RITMO · possessi per 48 minuti");
    out.push("");
    out.push(list(leaders(table, (m) => m.pace, { limit: 8 }), (n) => n.toFixed(1)));
    return out.join("\n");
  }

  if (has(q, "classifica", "miglior", "peggior", "pi", "performance", "lega", "squadre", "top", "percentile")) {
    out.push("CLASSIFICA PER PERFORMANCE INDEX");
    out.push("");
    table.teams.slice(0, 10).forEach((t, i) => {
      out.push(
        `${i + 1}. ${t.team.abbr} — PI ${table.pi[t.team.id]} · ${t.season.wins}-${t.season.losses} · Net ${fmtSigned(t.netRtg)}`,
      );
    });
    out.push("");
    out.push(`Ultime tre: ${table.teams.slice(-3).map((t) => `${t.team.abbr} (${table.pi[t.team.id]})`).join(", ")}.`);
    return out.join("\n");
  }

  return null;
}

/* -------------------------------------------------------------- llm glue --- */

export function buildLlmSystemPrompt(): string {
  return [
    "Sei CourtVision AI, un analista di basket che scrive in italiano.",
    "Rispondi SOLO con i dati forniti nel contesto: non inventare numeri, giocatori, quote o notizie.",
    "Se un dato manca, dillo esplicitamente invece di stimarlo.",
    "Struttura: 2-4 paragrafi brevi oppure elenco puntato, massimo 220 parole.",
    "Quando parli di scommesse usa probabilità, EV e stake frazionata; non promettere vincite e ricorda che il modello può sbagliare.",
    "Quando consigli una giocata, spiega in una frase perché: confronta la probabilità del modello con quella implicita e indica il fattore chiave (linea, ritmo, difesa o infortuni).",
    "Cita i numeri chiave (proiezione, margine, totale, probabilità, EV) tra parentesi.",
    "Le quote sono sempre europee (decimali): non usare il formato americano.",
  ].join(" ");
}

export function buildLlmContext(ctx: AnalystContext): string {
  const parts: string[] = [];
  if (ctx.game) {
    const a = ctx.game;
    const p = a.projection;
    parts.push(
      [
        `PARTITA: ${a.game.away.name} @ ${a.game.home.name}`,
        `Stato: ${a.game.status.detail || a.game.status.short}`,
        `Record: ${a.game.away.records.overall ?? "?"} vs ${a.game.home.records.overall ?? "?"}`,
        `Proiezione modello: ${p.homePts} - ${p.awayPts} (margine ${p.margin}, totale ${p.total}, possessi ${p.pace})`,
        `Probabilità vittoria interna: ${(p.homeProb * 100).toFixed(1)}%`,
        `Rating: ${a.home.team.abbr} ORtg ${a.home.offRtg.toFixed(1)} DRtg ${a.home.defRtg.toFixed(1)}; ${a.away.team.abbr} ORtg ${a.away.offRtg.toFixed(1)} DRtg ${a.away.defRtg.toFixed(1)}`,
        `Stile: ${a.tactical.home.identity} ${a.tactical.away.identity}`,
        `Mercato: ${a.primary ? `${a.primary.provider} spread ${a.primary.homeSpread}, totale ${a.primary.total}, ML (EU) ${fmtOdds(a.primary.homeML?.american)}/${fmtOdds(a.primary.awayML?.american)}` : "non disponibile"}`,
        `Infortuni: ${a.injuries.map((i) => `${i.name} (${i.teamAbbr}) ${i.status}`).join("; ") || "nessuno"}`,
        `Contratti top: ${a.contracts.map((c) => `${c.name} ${fmtSalary(c.salary)}`).join("; ")}`,
        `Simulazione Monte Carlo: ${a.simulation.iterations} partite, casa ${(a.simulation.homeWinProb * 100).toFixed(1)}%, margine mediano ${a.simulation.medianMargin.toFixed(1)}, totale mediano ${a.simulation.medianTotal.toFixed(1)}`,
        `Forma: ${a.game.home.abbr} L5 ${a.forms.home.last5.wins}-${a.forms.home.last5.losses} (${a.forms.home.last5.margin.toFixed(1)}), riposo ${a.forms.home.restDays ?? "n/d"}; ${a.game.away.abbr} L5 ${a.forms.away.last5.wins}-${a.forms.away.last5.losses} (${a.forms.away.last5.margin.toFixed(1)}), riposo ${a.forms.away.restDays ?? "n/d"}`,
        `Pick modello: ${a.picks.map((k) => `${k.label} @ ${fmtOdds(k.american)} prob ${(k.prob * 100).toFixed(1)}% EV ${(k.ev * 100).toFixed(1)}% stake ${k.stake}%`).join(" | ") || "nessuna"}`,
        `Prop giocatori: ${a.playerProps.map((k) => `${k.playerName} ${k.lineLabel} prob ${(k.probability * 100).toFixed(1)}% proiezione ${k.expected} quota minima ${k.minOdds}`).join(" | ") || "nessuna"}`,
      ].join("\n"),
    );
  }
  if (ctx.slate?.games.length) {
    parts.push(
      `GIORNATA (${ctx.slate.games.length} partite): ` +
        ctx.slate.games
          .map((g) => {
            const pr = ctx.slate?.projections[g.id];
            const mk = ctx.slate?.markets[g.id];
            return `${g.away.abbr}@${g.home.abbr} proiezione ${pr ? `${pr.homePts}-${pr.awayPts} tot ${pr.total} home ${(pr.homeProb * 100).toFixed(0)}%` : "n/d"}${mk ? ` linea ${mk.homeSpread}/${mk.total}` : ""}`;
          })
          .join(" | "),
    );
  }
  if (ctx.injuries?.length) {
    parts.push(
      `INFERMERIA LEGA: ${ctx.injuries
        .slice(0, 14)
        .map((i) => `${i.name} (${i.teamAbbr}) ${i.status}`)
        .join("; ")}`,
    );
  }
  if (ctx.team) {
    const m = ctx.team.metrics;
    parts.push(
      `SQUADRA: ${ctx.team.ref.name} · record ${m ? `${m.season.wins}-${m.season.losses}` : "?"} · PI ${ctx.team.pi ?? "?"} · Net ${m ? m.netRtg.toFixed(1) : "?"} · ORtg ${m ? m.offRtg.toFixed(1) : "?"} · DRtg ${m ? m.defRtg.toFixed(1) : "?"} · ritmo ${m ? m.pace.toFixed(1) : "?"} · infortuni: ${ctx.team.injuries.map((i) => `${i.name} ${i.status}`).join(", ") || "nessuno"}`,
    );
  }
  if (ctx.team2) {
    const m = ctx.team2.metrics;
    parts.push(`SQUADRA 2: ${ctx.team2.ref.name} · PI ${ctx.team2.pi ?? "?"} · Net ${m ? m.netRtg.toFixed(1) : "?"}`);
  }
  if (ctx.player) {
    const s = ctx.player.season;
    parts.push(
      `GIOCATORE: ${ctx.player.name} (${ctx.player.teamAbbr ?? "?"}) · PI ${ctx.player.pi ?? "?"} · ${s ? `${s.pts.toFixed(1)} punti, ${s.reb.toFixed(1)} rimbalzi, ${s.ast.toFixed(1)} assist, FG ${s.fgPct.toFixed(1)}%, 3P ${s.tpPct.toFixed(1)}%` : "statistiche non disponibili"} · contratto: ${ctx.playerContract?.current?.salary ? fmtSalary(ctx.playerContract.current.salary) : "n/d"} · infortunio: ${ctx.injuries?.find((i) => i.athleteId === ctx.player?.id)?.status ?? "nessuno"}`,
    );
  }
  if (ctx.player2) {
    const s = ctx.player2.season;
    parts.push(
      `GIOCATORE 2: ${ctx.player2.name} (${ctx.player2.teamAbbr ?? "?"}) · PI ${ctx.player2.pi ?? "?"} · ${s ? `${s.pts.toFixed(1)} punti, ${s.reb.toFixed(1)} rimbalzi, ${s.ast.toFixed(1)} assist, FG ${s.fgPct.toFixed(1)}%, 3P ${s.tpPct.toFixed(1)}%` : "statistiche non disponibili"}`,
    );
  }
  if (ctx.leaders?.length) {
    parts.push(
      `CLASSIFICA GIOCATORI (${ctx.leaderMetric ?? "metrica"}): ${ctx.leaders
        .slice(0, 10)
        .map((l, i) => `${i + 1}. ${l.name} (${l.teamAbbr ?? "?"}) ${l.apg.toFixed(1)} AST / ${l.ppg.toFixed(1)} PTS`)
        .join(" | ")}`,
    );
  }
  if (ctx.league) {
    parts.push(
      `CLASSIFICA PI (top 8): ${ctx.league.teams.slice(0, 8).map((t) => `${t.team.abbr} ${ctx.league?.pi[t.team.id]}`).join(", ")}`,
    );
  }
  if (ctx.news?.length) {
    parts.push(`NOTIZIE: ${ctx.news.map((n) => n.headline).join(" | ")}`);
  }
  return parts.join("\n\n");
}
