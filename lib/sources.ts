export type SourceStatus = "gratis" | "freemium" | "abbonamento" | "offline";

export interface DataSource {
  name: string;
  href?: string;
  category: string;
  status: SourceStatus;
  note: string;
}

export const DATA_SOURCES: DataSource[] = [
  {
    name: "ESPN",
    href: "https://www.espn.com/nba/",
    category: "Dati live dell'app",
    status: "gratis",
    note: "Scoreboard, play-by-play, infortuni, roster, contratti e quote: è l'unica fonte che alimenta i calcoli in tempo reale.",
  },
  {
    name: "StatMuse API",
    href: "https://developer.statmuse.com/",
    category: "Verifica statistica · opzionale",
    status: "abbonamento",
    note: "API REST ufficiale per domande NBA e dati strutturati. Viene interrogata solo se STATMUSE_API_KEY è configurata; senza chiave l'app resta sul feed ESPN.",
  },
  {
    name: "Basketball Reference",
    href: "https://www.basketball-reference.com/",
    category: "Storico e verifica",
    status: "gratis",
    note: "Box score, splits e metriche storiche. Link di verifica: non scrapiamo né ripubblichiamo i suoi dati. L'accesso strutturato al database è Stathead, in abbonamento.",
  },
  {
    name: "NBA.com",
    href: "https://www.nba.com/",
    category: "Fonte ufficiale",
    status: "gratis",
    note: "News, calendario e statistiche ufficiali. I contenuti NBA non vengono copiati: sono consultabili tramite link.",
  },
  {
    name: "NBA Stats",
    href: "https://www.nba.com/stats/",
    category: "Statistiche ufficiali",
    status: "gratis",
    note: "Interfaccia ufficiale per statistiche tradizionali, advanced e tracking. La voce “NBA CSS” è stata interpretata come NBA Stats.",
  },
  {
    name: "Spotrac",
    href: "https://www.spotrac.com/nba/",
    category: "Contratti e salary cap",
    status: "freemium",
    note: "Riferimento per contratti, cap, luxury tax e apron. In app i salari restano quelli del roster ESPN.",
  },
  {
    name: "Cleaning the Glass",
    href: "https://cleaningtheglass.com/",
    category: "Metriche avanzate",
    status: "abbonamento",
    note: "Statistiche ripulite da garbage time e heaves. L'accesso è in abbonamento: non ne ripubblichiamo i dati.",
  },
  {
    name: "NBA Wowy",
    category: "WOWY · non disponibile",
    status: "offline",
    note: "Il dominio non è più raggiungibile nel 2026. Lo teniamo come riferimento storico, non come fonte attiva.",
  },
  {
    name: "Databallr WOWY",
    href: "https://databallr.com/wowy",
    category: "WOWY · sostituto",
    status: "gratis",
    note: "Sostituto attivo per combinazioni on/off e WOWY, con filtri per lineup, avversari e garbage time.",
  },
];

export interface Tipster {
  name: string;
  handle: string;
  platform: string;
  href: string;
  focus: string;
  note: string;
}

export const ITALIAN_TIPSTERS: Tipster[] = [
  {
    name: "Dunkest Tips",
    handle: "@DunkestTips",
    platform: "Telegram",
    href: "https://t.me/DunkestTips",
    focus: "NBA · player props",
    note: "Canale del team Dunkest, verticale su basket e NBA: pronostici, quote e infortuni.",
  },
  {
    name: "Basket SuperScommesse",
    handle: "@pronosticibasket",
    platform: "Telegram",
    href: "https://t.me/s/pronosticibasket",
    focus: "NBA · Eurolega · Serie A1",
    note: "Canale pubblico con analisi quotidiane e resoconti. I risultati sono autodichiarati, non certificati.",
  },
  {
    name: "Profeta NBA",
    handle: "@profeta_nba",
    platform: "Instagram",
    href: "https://www.instagram.com/profeta_nba/",
    focus: "NBA",
    note: "Profilo pubblico dedicato all'NBA, con analisi e multiple.",
  },
  {
    name: "Powerr",
    handle: "@the_poweeer",
    platform: "Instagram",
    href: "https://www.instagram.com/the_poweeer/",
    focus: "Basket · multiple",
    note: "Ex cestista e presenza fissa a TipStop; contenuti su basket e multiple, non solo NBA.",
  },
];

export const SOURCE_DISCLAIMER =
  "Le fonti esterne sono link di approfondimento e, quando configurata, l'API ufficiale StatMuse. Non facciamo scraping, non ripubblichiamo dataset e non usiamo contenuti a pagamento senza accesso. I calcoli principali restano quelli del feed pubblico ESPN; Basketball Reference è un link di verifica, non un feed automatico.";

export const TIPSTER_DISCLAIMER =
  "Non è una classifica ufficiale né una certificazione di rendimento: è una selezione editoriale di profili pubblici specializzati in basket/NBA. Molti usano link affiliati e nessun ROI è verificato in modo indipendente. I loro pronostici non entrano nel modello e non sono garanzie di vincita. Gioco vietato ai minori di 18 anni.";
