import type { NewsItem, TeamRef } from "./euroleague";
import { clamp } from "./analytics";

export type NewsTone = "positive" | "negative" | "neutral";

export interface NewsSignal {
  teamId: string;
  teamAbbr: string;
  adjustment: number;
  headlines: {
    headline: string;
    published: string;
    link?: string;
    tone: NewsTone;
  }[];
  summary: string;
}

const NEGATIVE: RegExp[] = [
  /\binjur(y|ed|ies)\b/i,
  /\bsurgery\b/i,
  /\bout\b/i,
  /\bsuspend(ed|ion)?\b/i,
  /\btrade request\b/i,
  /\btrade demand\b/i,
  /\bunhappy\b/i,
  /\bconflict\b/i,
  /\bdrama\b/i,
  /\blocker room\b/i,
  /\blosing streak\b/i,
  /\bslump\b/i,
  /\bquestionable\b/i,
  /\bdoubtful\b/i,
  /\bpersonal reasons\b/i,
];

const POSITIVE: RegExp[] = [
  /\breturn(s|ed|ing)?\b/i,
  /\bcleared\b/i,
  /\bavailable\b/i,
  /\bhealthy\b/i,
  /\bwin streak\b/i,
  /\bcareer[- ]high\b/i,
  /\bseason[- ]high\b/i,
  /\bextension\b/i,
  /\bsigned\b/i,
];

function scoreText(text: string): { score: number; tone: NewsTone } {
  const negative = NEGATIVE.reduce((n, re) => n + (re.test(text) ? 1 : 0), 0);
  const positive = POSITIVE.reduce((n, re) => n + (re.test(text) ? 1 : 0), 0);
  const score = positive - negative;
  return { score, tone: score > 0 ? "positive" : score < 0 ? "negative" : "neutral" };
}

function mentionsTeam(text: string, team: TeamRef): boolean {
  const haystack = text.toLowerCase();
  const names = [team.name, team.shortName, team.abbr]
    .filter(Boolean)
    .map((value) => value.toLowerCase());
  return names.some((name) => {
    if (name.length <= 3) return new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(haystack);
    return haystack.includes(name);
  });
}

/**
 * EuroLeague's news endpoint is league-wide, not a verified locker-room feed. The
 * signal is deliberately small and capped: headlines can add context, but they
 * must never dominate a projection built on results and availability.
 */
export function buildNewsSignals(news: NewsItem[], teams: TeamRef[]): NewsSignal[] {
  const out: NewsSignal[] = [];

  for (const team of teams) {
    const headlines: NewsSignal["headlines"] = [];
    let total = 0;

    for (const item of news) {
      const text = `${item.headline} ${item.description}`;
      if (!mentionsTeam(text, team)) continue;
      const { score, tone } = scoreText(text);
      if (!score) continue;
      total += clamp(score * 0.18, -0.4, 0.4);
      headlines.push({
        headline: item.headline,
        published: item.published,
        link: item.link,
        tone,
      });
    }

    if (!headlines.length) continue;
    const adjustment = clamp(total, -0.6, 0.6);
    out.push({
      teamId: team.id,
      teamAbbr: team.abbr,
      adjustment,
      headlines: headlines.slice(0, 3),
      summary:
        adjustment < 0
          ? "Notizie EuroLeague con tono negativo: peso ridotto, massimo -0,6 punti."
          : "Notizie EuroLeague con tono positivo: peso ridotto, massimo +0,6 punti.",
    });
  }

  return out;
}
