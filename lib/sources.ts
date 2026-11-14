export type SourceStatus = "gratis" | "freemium" | "abbonamento" | "offline";

export interface DataSource {
  name: string;
  href?: string;
  category: string;
  status: SourceStatus;
  note: string;
}

/**
 * Fonti EuroLeague. Le prime alimentano l'app, le altre sono link di verifica:
 * non facciamo scraping e non ripubblichiamo dataset proprietari.
 */
export const DATA_SOURCES: DataSource[] = [
  {
    name: "EuroLeague Basketball",
    href: "https://www.euroleaguebasketball.net/euroleague/",
    category: "Dati live dell'app",
    status: "gratis",
    note: "Fonte ufficiale: calendario, risultati, parziali, box score, play-by-play, tiri con coordinate, roster e classifiche.",
  },
  {
    name: "EuroLeague Stats",
    href: "https://www.euroleaguebasketball.net/euroleague/stats/",
    category: "Statistiche ufficiali",
    status: "gratis",
    note: "Hub ufficiale delle statistiche: medie di squadra e giocatore, PIR, percentuali e classifiche filtrabili per fase.",
  },
  {
    name: "EuroLeague TV",
    href: "https://www.euroleague.tv/",
    category: "Video e highlights",
    status: "abbonamento",
    note: "Streaming ufficiale delle partite e degli highlights. L'app non incorpora il video: mostra il play-by-play testuale.",
  },
  {
    name: "RealGM EuroLeague",
    href: "https://basketball.realgm.com/international/league/1/Euroleague",
    category: "Statistiche e roster",
    status: "gratis",
    note: "Box score, roster, trasferimenti e storico delle squadre europee. Link di verifica, nessun dato importato.",
  },
  {
    name: "BasketNews",
    href: "https://basketnews.com/",
    category: "Notizie e analisi",
    status: "gratis",
    note: "Copertura quotidiana dell'EuroLeague: mercato, infortuni, approfondimenti tattici e statistiche.",
  },
  {
    name: "Eurohoops",
    href: "https://www.eurohoops.net/",
    category: "Notizie · feed dell'app",
    status: "gratis",
    note: "Il feed RSS di Eurohoops alimenta la sezione notizie: titoli, sommari e link agli articoli originali.",
  },
  {
    name: "Sportando",
    href: "https://sportando.basketball/",
    category: "Notizie in italiano",
    status: "gratis",
    note: "Mercato e notizie EuroLeague in italiano, con aggiornamenti su roster e infortuni.",
  },
  {
    name: "Eurobasket.com",
    href: "https://www.eurobasket.com/Euroleague/basketball.aspx",
    category: "Database e statistiche",
    status: "gratis",
    note: "Storico europeo, statistiche per stagione e profili giocatori. Consultazione tramite link.",
  },
  {
    name: "Proballers",
    href: "https://www.proballers.com/basketball/league/1/euroleague",
    category: "Statistiche e biografie",
    status: "gratis",
    note: "Medie, game log e carriere dei giocatori EuroLeague in formato tabellare.",
  },
  {
    name: "Flashscore EuroLeague",
    href: "https://www.flashscore.com/basketball/europe/euroleague/",
    category: "Risultati e classifiche",
    status: "gratis",
    note: "Risultati, calendario e classifiche aggiornate, utile per un controllo incrociato dei punteggi.",
  },
  {
    name: "Sofascore EuroLeague",
    href: "https://www.sofascore.com/tournament/basketball/europe/euroleague/138",
    category: "Risultati e statistiche",
    status: "gratis",
    note: "Statistiche di squadra e giocatore, formazioni e valutazioni partita per partita.",
  },
  {
    name: "HoopsHype · salari EuroLeague",
    href: "https://hoopshype.com/salaries/euroleague/",
    category: "Contratti e salari",
    status: "freemium",
    note: "Riferimento per i monte ingaggi EuroLeague. L'app non mostra salari perché la lega non pubblica i contratti.",
  },
  {
    name: "3StepsBasket",
    href: "https://www.3stepsbasket.com/",
    category: "Analisi tattica in italiano",
    status: "gratis",
    note: "Analisi tecnica e tattica del basket europeo, con focus EuroLeague.",
  },
  {
    name: "InStat Sport",
    href: "https://instatsport.com/basketball",
    category: "Tracking · a pagamento",
    status: "abbonamento",
    note: "Dati di tracking e video tagging usati dai club. Accesso professionale: non ne ripubblichiamo i dati.",
  },
  {
    name: "BallinEurope",
    href: "https://www.ballineurope.com/",
    category: "Approfondimento",
    status: "gratis",
    note: "Blog di analisi sul basket europeo, con riepiloghi e letture dei risultati EuroLeague.",
  },
  {
    name: "TalkBasket",
    href: "https://www.talkbasket.net/",
    category: "Notizie e forum",
    status: "gratis",
    note: "Notizie, interviste e discussione sulla pallacanestro europea.",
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

/** Profili pubblici italiani che seguono anche l'EuroLeague. */
export const ITALIAN_TIPSTERS: Tipster[] = [
  {
    name: "Basket SuperScommesse",
    handle: "@pronosticibasket",
    platform: "Telegram",
    href: "https://t.me/s/pronosticibasket",
    focus: "EuroLeague · Serie A1",
    note: "Canale pubblico con analisi quotidiane e resoconti. I risultati sono autodichiarati, non certificati.",
  },
  {
    name: "3StepsBasket",
    handle: "@3stepsbasket",
    platform: "Sito",
    href: "https://www.3stepsbasket.com/",
    focus: "EuroLeague · tattica",
    note: "Analisi tecnica e tattica: utile per capire il contesto prima di guardare i numeri.",
  },
  {
    name: "Dunkest",
    handle: "@dunkest",
    platform: "Telegram",
    href: "https://t.me/dunkest",
    focus: "Basket · fantasy e pronostici",
    note: "Canale del team Dunkest, verticale su basket europeo e fantasy: pronostici, quote e infortuni.",
  },
  {
    name: "Powerr",
    handle: "@the_poweeer",
    platform: "Instagram",
    href: "https://www.instagram.com/the_poweeer/",
    focus: "Basket europeo · multiple",
    note: "Ex cestista e presenza fissa a TipStop; contenuti su basket e multiple, non solo EuroLeague.",
  },
];

export const SOURCE_DISCLAIMER =
  "Le fonti esterne sono link di approfondimento. I calcoli dell'app usano le API pubbliche ufficiali di EuroLeague Basketball; le notizie arrivano dal feed RSS di Eurohoops con link agli articoli originali. Non facciamo scraping, non ricostruiamo database e non ripubblichiamo contenuti a pagamento senza accesso.";

export const TIPSTER_DISCLAIMER =
  "Non è una classifica ufficiale né una certificazione di rendimento: è una selezione editoriale di profili pubblici che seguono il basket europeo. Molti usano link affiliati e nessun ROI è verificato in modo indipendente. I loro pronostici non entrano nel modello e non sono garanzie di vincita. Gioco vietato ai minori di 18 anni.";
