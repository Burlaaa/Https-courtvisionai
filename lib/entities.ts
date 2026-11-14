import type { TeamRef } from "./euroleague";
import type { PlayerIndexEntry } from "./player";

/** Nicknames that do not appear in the EuroLeague team name. */
const ALIASES: Record<string, string> = {
  dubs: "GS",
  sixers: "PHI",
  "76ers": "PHI",
  wolves: "MIN",
  blazers: "POR",
  knicks: "NY",
  cavs: "CLE",
  mavs: "DAL",
  hawks: "ATL",
  magic: "ORL",
  thunder: "OKC",
  nuggets: "DEN",
  bucks: "MIL",
  bulls: "CHI",
  celtics: "BOS",
  lakers: "LAL",
  clippers: "LAC",
  suns: "PHX",
  kings: "SAC",
  spurs: "SA",
  rockets: "HOU",
  grizzlies: "MEM",
  pelicans: "NO",
  raptors: "TOR",
  pistons: "DET",
  pacers: "IND",
  hornets: "CHA",
  wizards: "WSH",
  jazz: "UTA",
  nets: "BKN",
};

/** Single-word nicknames that are also common Italian/English words. */
const AMBIGUOUS = new Set(["heat", "magic", "thunder", "jazz", "kings", "nets"]);

const normalize = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()} `;

export function findTeams(question: string, teams: TeamRef[], limit = 2): TeamRef[] {
  const q = normalize(question);
  const lower = question.toLowerCase();
  const heatMapQuery = /heat\s*map|heatmap|mappa dei tiri|mappa tiri/.test(lower);
  const hits: { team: TeamRef; score: number }[] = [];

  for (const t of teams) {
    let score = 0;

    const full = t.name.toLowerCase();
    if (q.includes(` ${full} `)) score = Math.max(score, 40);

    for (const word of full.split(" ")) {
      if (word.length < 4) continue;
      if (AMBIGUOUS.has(word)) continue;
      if (q.includes(` ${word} `)) score = Math.max(score, word.length);
    }

    const nick = t.shortName.toLowerCase();
    if (nick.length >= 4 && !AMBIGUOUS.has(nick)) {
      if (q.includes(` ${nick} `) || q.includes(` ${nick}s `)) score = Math.max(score, nick.length + 3);
    }
    if (nick === "heat" && !heatMapQuery && q.includes(" heat ")) score = Math.max(score, 10);

    // Abbreviations only when the user typed them uppercase, otherwise "chi" would mean Chicago.
    if (t.abbr.length >= 3) {
      const re = new RegExp(`(^|[^\\p{L}])${t.abbr}([^\\p{L}]|$)`, "u");
      if (re.test(question)) score = Math.max(score, 14);
    }

    for (const [alias, abbr] of Object.entries(ALIASES)) {
      if (abbr === t.abbr && q.includes(` ${alias} `)) score = Math.max(score, alias.length + 2);
    }

    if (score > 0) hits.push({ team: t, score });
  }

  return hits
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((h) => h.team);
}

const nameKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export function findPlayers(question: string, players: PlayerIndexEntry[], limit = 3): PlayerIndexEntry[] {
  const q = ` ${nameKey(question)} `;
  const hits: { player: PlayerIndexEntry; score: number }[] = [];

  for (const player of players) {
    const full = nameKey(player.name);
    if (!full) continue;

    let score = 0;
    if (q.includes(` ${full} `)) {
      score = full.length + 30;
    } else {
      const parts = full.split(" ");
      const last = parts[parts.length - 1];
      if (last.length >= 4 && q.includes(` ${last} `)) score = last.length;
    }

    if (score > 0) hits.push({ player, score });
  }

  return hits
    .sort((a, b) => b.score - a.score)
    .filter(
      (hit, index, all) =>
        index === 0 || all.findIndex((other) => other.player.id === hit.player.id) === index,
    )
    .slice(0, limit)
    .map((hit) => hit.player);
}

export function findPlayer(question: string, players: PlayerIndexEntry[]): PlayerIndexEntry | null {
  return findPlayers(question, players, 1)[0] ?? null;
}
