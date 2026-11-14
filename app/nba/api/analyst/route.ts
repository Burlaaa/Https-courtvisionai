import { analyzeSlate, getGameAnalysis } from "@/nba/lib/game";
import { getContract, getInjuries, getNews, getSlate, getStatLeaders, getTeams } from "@/nba/lib/espn";
import { getRecentGames } from "@/nba/lib/analytics";
import { getLeagueTable } from "@/nba/lib/league";
import {
  contractFromRoster,
  getPlayerIndex,
  getPlayerProfile,
  searchPlayersByName,
  type PlayerIndexEntry,
} from "@/nba/lib/player";
import { getTeamDossier } from "@/nba/lib/team";
import { findPlayers, findTeams } from "@/nba/lib/entities";
import { buildLlmContext, type AnalystContext } from "@/nba/lib/analyst";
import { answerFromContext, composePlainText, mergeSources, type AnalystSource } from "@/nba/lib/analyst-engine";
import {
  mergeFollowUp,
  planQuestion,
  properNames,
  statLeaderSort,
  type ChatTurn,
  type QuestionPlan,
  type StatMetric,
} from "@/nba/lib/analyst-intent";
import { answerFromWeb, refineWithLlm, researchWeb } from "@/nba/lib/analyst-llm";
import { askStatMuse, hasStatMuseApi } from "@/nba/lib/statmuse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_QUESTION = 1200;
const MAX_HISTORY_TURNS = 8;

function parseHistory(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(-MAX_HISTORY_TURNS)
    .map((turn) => {
      const row = turn as Record<string, unknown>;
      const role = row?.role === "assistant" ? "assistant" : row?.role === "user" ? "user" : null;
      const text = typeof row?.text === "string" ? row.text.trim().slice(0, 900) : "";
      return role && text ? { role, text } : null;
    })
    .filter((turn): turn is ChatTurn => Boolean(turn));
}

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

/** Retry an empty upstream result once; ESPN occasionally returns a transient 429/empty body. */
async function retryArray<T>(run: () => Promise<T[]>, attempts = 2, delayMs = 700): Promise<T[]> {
  let out: T[] = [];
  for (let attempt = 0; attempt < attempts; attempt++) {
    out = await run();
    if (out.length) return out;
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return out;
}

async function retryValue<T>(run: () => Promise<T | null>, attempts = 3, delayMs = 500): Promise<T | null> {
  let out: T | null = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    out = await run();
    if (out) return out;
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return out;
}

export async function POST(req: Request) {
  let question = "";
  let gameId: string | undefined;
  let history: ChatTurn[] = [];

  try {
    const body = await req.json();
    question = String(body?.question ?? "").slice(0, MAX_QUESTION).trim();
    gameId = body?.gameId ? String(body.gameId) : undefined;
    history = parseHistory(body?.history);
  } catch {
    return json({ error: "Richiesta non valida" }, 400);
  }

  if (!question) return json({ error: "Domanda vuota" }, 400);

  // Short follow-ups need the previous user turn to keep their subject:
  // "e chi è secondo?" inherits metric and competition from the last question.
  const effectiveQuestion = mergeFollowUp(history, question);
  const plan = planQuestion(effectiveQuestion);
  const q = effectiveQuestion.toLowerCase();
  // "e chi è secondo?" inherits the metric from the previous turn but must
  // answer the ranking, not re-open the player mentioned in that turn.
  const asksNextRank = /\b(chi (e|è) (secondo|terzo|quarto)|il (secondo|terzo))\b/i.test(question);

  const [slate, injuries, teams] = await Promise.all([getSlate(), getInjuries(), getTeams()]);
  const teamMatches = findTeams(effectiveQuestion, teams, 3);

  // Resolve player names only when the question can plausibly contain one.
  // This avoids downloading all rosters for pure league/market questions.
  const canContainPlayer =
    !gameId &&
    !asksNextRank &&
    teamMatches.length <= 1 &&
    (plan.hasProperName ||
      plan.intent === "player" ||
      plan.intent === "compare" ||
      plan.intent === "news" ||
      plan.intent === "web" ||
      Boolean(plan.metric && plan.wantsRank));
  let playerMatches: PlayerIndexEntry[] = [];
  if (canContainPlayer) {
    // Prefer the direct search for explicit names: it is one request instead
    // of 30 roster requests and still works when the full index is cold.
    const names = properNames(effectiveQuestion);
    if (names.length) {
      const lookup = await Promise.all(
        names
          .slice(0, plan.wantsCompare ? 2 : 1)
          .map((name) => retryArray(() => searchPlayersByName(name), 2, 650)),
      );
      playerMatches = findPlayers(
        effectiveQuestion,
        lookup.flat(),
        plan.intent === "compare" ? 3 : 2,
      );
    }
    if (!playerMatches.length || (plan.wantsCompare && playerMatches.length < 2)) {
      const playerIndex = await retryArray(() => getPlayerIndex(), 2, 900);
      playerMatches = findPlayers(
        effectiveQuestion,
        playerIndex,
        plan.intent === "compare" ? 3 : 2,
      );
    }
  }
  if (plan.wantsCompare) {
    // Keep the user's order ("Trae Young e Luka Doncic"), not the name-index order.
    playerMatches.sort((a, b) => {
      const q = effectiveQuestion.toLowerCase();
      const aAt = q.indexOf(a.name.toLowerCase());
      const bAt = q.indexOf(b.name.toLowerCase());
      return (aAt < 0 ? Number.MAX_SAFE_INTEGER : aAt) - (bAt < 0 ? Number.MAX_SAFE_INTEGER : bAt);
    });
  }

  const prefersDossier =
    Boolean(plan.metric && teamMatches.length === 1) ||
    plan.wantsNews ||
    plan.intent === "news" ||
    /(roster|giocatori|monte ingaggi|payroll|heat|heatmap|mappa|tiri|tiro|highlight|giocate|ultime partite|forma|contratt|salar|difesa|difensiv|attacco|offensiv|ritmo|classifica|percentil|performance index)/.test(
      q,
    );

  let game: AnalystContext["game"] = null;
  let team: AnalystContext["team"] = null;
  let team2: AnalystContext["team2"] = null;
  let player: AnalystContext["player"] = null;
  let player2: AnalystContext["player"] = null;
  let playerContract: AnalystContext["playerContract"] = null;
  let playerGames: AnalystContext["playerGames"] = undefined;
  let league: AnalystContext["league"] = null;
  const playerRequested =
    canContainPlayer &&
    playerMatches.length > 0 &&
    (plan.intent === "player" || plan.intent === "compare" || plan.wantsRank);

  if (gameId) {
    game = await getGameAnalysis(gameId);
  } else if (playerMatches.length >= 2 && plan.wantsCompare) {
    // Player-vs-player comparison is a first-class question, not a team game.
    [player, player2] = await Promise.all([
      retryValue(() => getPlayerProfile(playerMatches[0].id)),
      retryValue(() => getPlayerProfile(playerMatches[1].id)),
    ]);
  } else if (playerMatches.length >= 1) {
    // A named player wins over a single team name: "Trae Young degli Hawks"
    // must answer about Trae Young, not serve the Hawks dossier.
    player = await retryValue(() => getPlayerProfile(playerMatches[0].id));
    if (player) {
      const selectedPlayer = player;
      [playerContract, playerGames] = await Promise.all([
        getContract(selectedPlayer.id).then(
          (contract) =>
            contract ?? (selectedPlayer.teamId ? contractFromRoster(selectedPlayer.teamId, selectedPlayer.id) : null),
        ),
        selectedPlayer.teamId ? getRecentGames(selectedPlayer.teamId, 3) : Promise.resolve([]),
      ]);
    }
  } else if (teamMatches.length === 2) {
    const [a, b] = teamMatches;
    const matchup = slate.games.find(
      (entry) => (entry.home.id === a.id && entry.away.id === b.id) || (entry.home.id === b.id && entry.away.id === a.id),
    );
    if (matchup && !prefersDossier && !plan.wantsCompare) {
      game = await getGameAnalysis(matchup.id);
    } else {
      [team, team2] = await Promise.all([
        getTeamDossier(a.id, { recent: true, roster: true }),
        getTeamDossier(b.id, { recent: true, roster: true }),
      ]);
    }
  } else if (teamMatches.length === 1) {
    const matchedTeam = teamMatches[0];
    const matchup = slate.games.find(
      (entry) => entry.home.id === matchedTeam.id || entry.away.id === matchedTeam.id,
    );
    if (matchup && !prefersDossier) {
      game = await getGameAnalysis(matchup.id);
    } else {
      team = await getTeamDossier(matchedTeam.id, { recent: true, roster: true });
    }
  }

  const metric: StatMetric | null =
    plan.metric ??
    (plan.intent === "leaders" && !team ? "pts" : null);
  const leaderSort = statLeaderSort(metric);
  const needPlayerRank = Boolean(player && plan.wantsRank && leaderSort);
  const needGlobalLeaders = Boolean(
    !player &&
      !team &&
      (plan.intent === "leaders" || asksNextRank) &&
      teamMatches.length === 0 &&
      leaderSort,
  );
  const leaders =
    needPlayerRank || needGlobalLeaders
      ? await retryArray(
          () => getStatLeaders(leaderSort ?? "offensive.avgPoints", needPlayerRank ? 50 : 10),
          2,
          700,
        )
      : undefined;

  const leagueIntent =
    !playerRequested &&
    (plan.intent === "league" ||
      /(classifica|lega|luck|fortuna|performance index|percentile|migliori squadre|peggiori squadre)/.test(q));
  if (!game && !team && !player && !leaders?.length && leagueIntent) {
    league = await getLeagueTable();
  }

  const news =
    plan.wantsNews || plan.intent === "news" ? await getNews(8) : undefined;

  if (playerRequested && !player && !news) {
    return json(
      { error: "Dati del giocatore temporaneamente non disponibili. Riprova tra poco." },
      503,
    );
  }
  if (playerRequested && plan.wantsCompare && !player2 && !news) {
    return json(
      { error: "Dati del secondo giocatore temporaneamente non disponibili. Riprova tra poco." },
      503,
    );
  }
  if (
    !player &&
    !team &&
    !game &&
    !news &&
    (plan.intent === "player" || plan.intent === "compare" || plan.wantsRank)
  ) {
    return json(
      { error: "Non riesco a recuperare i dati del giocatore in questo momento. Riprova tra poco." },
      503,
    );
  }

  const needsSlate =
    !game &&
    !team &&
    !player &&
    !leaders?.length &&
    !league &&
    plan.intent !== "news" &&
    plan.intent !== "web";
  const slateAnalysis = needsSlate ? await analyzeSlate(slate.games, slate.date, slate.label) : null;

  const resolvedPlan: QuestionPlan = { ...plan, metric };
  if (player && player2) resolvedPlan.intent = "compare";
  else if (news) resolvedPlan.intent = "news";
  else if (player) resolvedPlan.intent = "player";
  else if (team) resolvedPlan.intent = "auto";
  else if (leaders?.length) resolvedPlan.intent = "leaders";
  else if (plan.intent === "leaders") resolvedPlan.intent = "leaders";
  else if (league) resolvedPlan.intent = "league";
  else if (plan.wantsWeb || plan.intent === "web") resolvedPlan.intent = "web";
  else if (slateAnalysis) resolvedPlan.intent = "slate";

  const ctx: AnalystContext = {
    slate: slateAnalysis,
    game,
    injuries,
    news,
    league,
    team,
    team2,
    player,
    player2,
    playerContract,
    playerGames: playerGames ?? undefined,
    leaders,
    leaderMetric: leaderSort ?? undefined,
    plan: resolvedPlan,
  };

  // Step 1: deterministic plan -> data -> computation -> verified answer.
  const base = answerFromContext(effectiveQuestion, ctx);
  const references = buildReferenceLinks(ctx);
  const baseWithReferences = references.length ? { ...base, references } : base;

  // Step 2: optional web research and StatMuse. Both are kept separate from
  // local facts and passed to the synthesis model as external evidence.
  const shouldResearch =
    plan.wantsWeb ||
    plan.intent === "news" ||
    plan.intent === "web" ||
    (!player && !team && !game && base.intent === "clarify");
  const shouldAskStatMuse =
    hasStatMuseApi() &&
    !plan.wantsNews &&
    !plan.wantsWeb &&
    plan.intent !== "news" &&
    plan.intent !== "web";
  const [web, statmuse] = await Promise.all([
    shouldResearch ? researchWeb(effectiveQuestion) : Promise.resolve(null),
    shouldAskStatMuse ? askStatMuse(effectiveQuestion) : Promise.resolve(null),
  ]);
  ctx.statmuse = statmuse;
  const enrichedBase = statmuse
    ? {
        ...baseWithReferences,
        dataUsed: [...baseWithReferences.dataUsed, "StatMuse API"],
        sources: mergeSources(baseWithReferences.sources, [statmuse.source]),
      }
    : baseWithReferences;

  // Step 3: optional multi-provider synthesis. If no provider is configured,
  // or the provider fails, the verified local answer remains authoritative.
  const refined = await refineWithLlm({
    question: effectiveQuestion,
    base: enrichedBase,
    context: ctx,
    web,
    statmuse,
    history,
  });
  if (refined) {
    return json({
      answer: composePlainText(refined.structured),
      structured: refined.structured,
      engine: "llm",
      provider: refined.provider,
      model: refined.model,
      webUsed: refined.webUsed,
      plan: summarizePlan(resolvedPlan),
      resolved: resolved(ctx),
    });
  }

  const structured = web ? answerFromWeb(enrichedBase, web) : enrichedBase;
  return json({
    answer: composePlainText(structured),
    structured,
    engine: "local",
    provider: "local",
    webUsed: Boolean(web),
    plan: summarizePlan(resolvedPlan),
    resolved: resolved(ctx),
  });
}

function summarizePlan(plan: QuestionPlan) {
  return {
    intent: plan.intent,
    metric: plan.metric,
    leader: plan.wantsLeader,
    rank: plan.wantsRank,
    web: plan.wantsWeb,
    news: plan.wantsNews,
    compare: plan.wantsCompare,
    period: plan.period,
    position: plan.rankPosition,
  };
}

function resolved(ctx: AnalystContext) {
  return {
    player: ctx.player?.name ?? null,
    player2: ctx.player2?.name ?? null,
    team: ctx.team?.ref.name ?? ctx.game?.game.home.shortName ?? null,
    opponent: ctx.team2?.ref.name ?? null,
    game: ctx.game ? `${ctx.game.game.away.abbr} @ ${ctx.game.game.home.abbr}` : null,
    league: Boolean(ctx.league),
    leaders: ctx.leaders?.length ?? 0,
    slate: Boolean(ctx.slate),
    news: ctx.news?.length ?? 0,
    statmuse: Boolean(ctx.statmuse),
  };
}

/** Link-only verification sources: no data is scraped from Basketball Reference. */
function buildReferenceLinks(ctx: AnalystContext): AnalystSource[] {
  const out: AnalystSource[] = [];
  const seen = new Set<string>();
  const add = (title: string, url: string) => {
    if (seen.has(url)) return;
    seen.add(url);
    out.push({ title, url });
  };

  if (ctx.player) {
    add(
      `Basketball Reference · ${ctx.player.name}`,
      `https://www.basketball-reference.com/search/search.fcgi?search=${encodeURIComponent(ctx.player.name)}`,
    );
  }
  if (ctx.team) {
    add(
      `Basketball Reference · ${ctx.team.ref.abbr}`,
      `https://www.basketball-reference.com/teams/${encodeURIComponent(ctx.team.ref.abbr)}/`,
    );
  }
  if (ctx.team2) {
    add(
      `Basketball Reference · ${ctx.team2.ref.abbr}`,
      `https://www.basketball-reference.com/teams/${encodeURIComponent(ctx.team2.ref.abbr)}/`,
    );
  }
  if (ctx.game) {
    for (const team of [ctx.game.game.home, ctx.game.game.away]) {
      add(
        `Basketball Reference · ${team.abbr}`,
        `https://www.basketball-reference.com/teams/${encodeURIComponent(team.abbr)}/`,
      );
    }
  }
  return out.slice(0, 2);
}
