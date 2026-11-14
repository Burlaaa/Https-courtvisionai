/**
 * Optional StatMuse API adapter.
 *
 * Docs: https://developer.statmuse.com/docs/asking-questions
 * Auth: x-statmuse-api-key, server-side only.
 *
 * The API is included with StatMuse+ and its terms describe personal,
 * non-commercial use. Keep the key in the environment, never in the browser.
 */

export interface StatMuseStat {
  label: string;
  value: string;
}

export interface StatMuseEvidence {
  text: string;
  question: string;
  stats: StatMuseStat[];
  source: { title: string; url: string };
  fetchedAt: string;
}

const ENDPOINT = "https://api.statmuse.com/sports/nba/v1/ask";
const DOCS = "https://www.statmuse.com/nba";
const MAX_QUESTION = 320;

/**
 * StatMuse espone un endpoint dedicato all'NBA: non lo usiamo per l'EuroLeague
 * per non mescolare dati di un'altra competizione. Resta disattivato.
 */
export function hasStatMuseApi(): boolean {
  return false;
}

function prettyLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (char) => char.toUpperCase())
    .slice(0, 48);
}

function extractStats(payload: unknown): StatMuseStat[] {
  const data = payload as Record<string, unknown> | null;
  const results = (data?.data as Record<string, unknown> | undefined)?.results;
  const first = Array.isArray(results) ? (results[0] as Record<string, unknown> | undefined) : undefined;
  const raw = first?.stats;
  if (!raw || typeof raw !== "object") return [];

  return Object.entries(raw as Record<string, unknown>)
    .slice(0, 8)
    .flatMap(([key, value]) => {
      const row = value as Record<string, unknown> | null;
      const display = row?.display ?? row?.value;
      if (typeof display !== "string" && typeof display !== "number") return [];
      return [{ label: prettyLabel(key), value: String(display).slice(0, 80) }];
    });
}

export async function askStatMuse(question: string): Promise<StatMuseEvidence | null> {
  void question;
  // Nessuna fonte StatMuse verificata per l'EuroLeague: meglio nessuna evidenza
  // esterna che un dato NBA presentato come EuroLeague.
  return null;
}

async function askStatMuseLegacy(question: string): Promise<StatMuseEvidence | null> {
  const key = process.env.STATMUSE_API_KEY?.trim();
  if (!key) return null;

  const input = question.replace(/\s+/g, " ").trim().slice(0, MAX_QUESTION);
  if (!input) return null;

  try {
    const url = new URL(ENDPOINT);
    url.searchParams.set("input", input);
    const res = await fetch(url, {
      headers: { "x-statmuse-api-key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as Record<string, unknown>;
    const answer = data.answer as Record<string, unknown> | undefined;
    const text = typeof answer?.text === "string" ? answer.text : typeof answer?.markdown === "string" ? answer.markdown : "";
    if (!text.trim()) return null;

    return {
      text: text.replace(/\s+/g, " ").trim().slice(0, 900),
      question: input,
      stats: extractStats(data),
      source: { title: "StatMuse API", url: DOCS },
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    // The analyst must keep working when the optional source is down or
    // over quota. The local EuroLeague-backed answer remains authoritative.
    return null;
  }
}
