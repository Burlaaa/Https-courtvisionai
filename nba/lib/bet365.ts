export const BET365_FALLBACK_URL = "https://www.bet365.it/";

/**
 * Bet365 does not expose a public odds API. This is an outbound link only:
 * a configured affiliate/deep link can be supplied through the environment,
 * otherwise we open the Italian sportsbook home page.
 */
export function bet365Url(): string {
  const configured = process.env.BET365_AFFILIATE_URL?.trim() || process.env.BET365_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) return configured;
  return BET365_FALLBACK_URL;
}

export const BET365_NOTE =
  "Bet365 non espone un'API pubblica: la quota va verificata sul sito. Il pulsante non piazza scommesse.";
