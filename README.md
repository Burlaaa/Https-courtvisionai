# CourtVision AI

Analista IA per l'NBA: unisce dati live, un modello statistico trasparente e un motore di analisi del mercato per
produrre proiezioni, letture tattiche, indici di performance e value bet motivate.

## Avvio sul tuo PC

Serve **Node.js 20 o superiore** (LTS da [nodejs.org](https://nodejs.org)). Il sito parla con le API pubbliche
dell'EuroLeague, quindi il PC deve avere la connessione attiva.

**Windows** — doppio click su `avvia.bat`. Installa le dipendenze al primo avvio, compila e apre
`http://127.0.0.1:3000` (usa `127.0.0.1`, non `localhost`: su Windows `localhost` può risolvere su IPv6, dove il
server non ascolta, e il browser mostra una pagina di errore anche se il server è attivo).

Se Chrome mostra "This page couldn't load" mentre la finestra nera dice `Ready`, prova `http://127.0.0.1:3000`,
poi un altro browser (Edge/Firefox) e infine disattiva in Chrome *Impostazioni → Privacy e sicurezza → Sicurezza →
Usa sempre connessioni sicure*, che a volte forza `https://` su un server locale solo `http`.

**macOS / Linux**

```bash
./avvia.sh
```

**A mano, in ogni sistema**

```bash
npm ci        # solo la prima volta (o npm install)
npm run build # solo quando il codice cambia
npm start     # http://127.0.0.1:3000
```

Per modificare il codice usa `npm run dev` (stessa porta, ricarica a caldo, più lento: non è la modalità che
serve per l'uso normale). Il server ascolta su `0.0.0.0:3000`, quindi dalla stessa rete puoi aprirlo anche dal
telefono con `http://IP-DEL-PC:3000`. Per fermarlo chiudi la finestra o premi `Ctrl+C`.

Le chiavi opzionali dell'analista AI vanno in un file `.env` nella cartella del progetto (vedi sotto); senza chiavi
il sito funziona con il motore locale.

## Cosa fa

- **Dashboard** (`/`) — partite del giorno, quote, probabilità del modello e proiezione del punteggio.
- **Dossier partita** (`/game/[id]`) — verdetto, proiezione, 10.000 simulazioni Monte Carlo, forma e riposo, stile,
  heat map, azioni, schemi, highlights, infortuni, contratti, mercato e bet consigliate con link Bet365.
- **Motore autonomo** — forma delle ultime 5/10, split casa/trasferta, riposo, infortuni e notizie ESPN entrano nella
  proiezione; il match viene simulato 10.000 volte e spread, totale e moneyline usano le frequenze simulate.
- **Risultati della notte** (`/notte`) — finali dell'ultima notte con parziali, momentum a finestra mobile di 3 minuti
  con run annotate, box score, protagonisti, play-by-play completo e clip video ESPN.
- **Squadre** (`/teams`) — le 30 squadre ordinate per **Performance Index**, con classifica completa.
- **Dossier squadra** (`/team/[id]`) — PI con componenti, radar percentile, metriche con rank di lega, heat map
  aggregata, tipologia di azioni, PI del roster, monte ingaggi, infermeria, risultati e highlights.
- **Giocatori** (`/players`) — database ricercabile di tutti i roster, salari e anni residui.
- **Dossier giocatore** (`/player/[id]`) — PI individuale, medie stagionali e carriera, heat map personale multi-partita,
  game log con impatto, contratto e highlights.
- **Insights** (`/insights`) — leaderboard di lega, squadre fortunate/sfortunate, serie, infermeria, scostamenti
  modello-mercato.
- **Mercato** (`/market`) — tutte le linee ordinate per EV, con probabilità simulate e miglior giocata per partita.
- **Analista AI** (`/analyst`) — chat in italiano che riconosce metrica, entità, confronti e verifiche, risponde con i dati del sito e, quando configurate, integra ricerca web e StatMuse API con fonti separate.
- **Fonti & metodo** (`/fonti`) — catalogo delle fonti NBA, conversione quote in formato europeo e profili pubblici
  di tipster italiani.

### Heat map

Coordinate reali dei tiri dal play-by-play, calibrate sulla geometria del campo NBA (arco 23,75 ft, angoli a 22 ft)
dopo un fit sui dati: errore mediano 0,38 ft, separazione 2PT/3PT perfetta sul campione di calibrazione. La pagina
squadra aggrega le ultime 3 partite, la pagina giocatore filtra gli stessi tiri per atleta.

### Highlights

Estratti dal play-by-play: canestri, stoppate e rubate, ordinati per importanza (clutch → and-one → dunk → stoppata →
rubata → tripla). Il "clutch" è un canestro nel quarto quarto o supplementare, negli ultimi 5 minuti, con margine ≤ 5.
Nella pagina `/notte` le clip video native (`videos` di ESPN) affiancano il feed testuale: il player non scarica il
video finché non viene aperto.

### Momentum

Il grafico di `/notte` non mostra il vantaggio cumulato: mostra la **media mobile a 3 minuti** del differenziale punti
(casa − trasferta). Sopra la linea la squadra di casa sta segnando più dell'avversaria in quella finestra, sotto il
contrario. Il vantaggio massimo, i cambi di vantaggio e la run più lunga restano calcolati sul margine cumulativo; le
prime tre run sono annotate con quarto e orologio.

### Performance Index

**Squadra**: media pesata dei percentili di lega — Net Rating 30%, ORtg 15%, DRtg 20%, eFG% 12%, palle perse 8%,
rimbalzi offensivi 7%, AST/TO 4%, FT rate 4%. Scala 0-100.

**Giocatore**: `PI = clamp(impatto / 45 × 100 + bonus efficienza)`, con
`impatto = PTS + 1,2·REB + 1,5·AST + 2·STL + 2·BLK − 1,2·TOV` e bonus su FG%/3P%/FT%.

## Dati

I calcoli principali usano endpoint pubblici ESPN, senza API key. StatMuse è una verifica esterna opzionale e richiede una chiave:

| Dato | Endpoint |
| --- | --- |
| Scoreboard / quote | `site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard` |
| Notizie | `site.api.espn.com/apis/site/v2/sports/basketball/nba/news` |
| Play-by-play, box score, injuries, pickcenter | `.../summary?event={id}` |
| Statistiche squadra | `.../teams/{id}/statistics` |
| Classifiche | `site.api.espn.com/apis/v2/sports/basketball/nba/standings` |
| Roster + salari | `.../teams/{id}/roster` |
| Contratti | `sports.core.api.espn.com/v2/.../athletes/{id}/contracts` |
| Medie e game log giocatore | `site.api.espn.com/apis/common/v3/.../athletes/{id}/overview` |

Ogni fetch ha timeout, cache e fallback: se una fonte cade la pagina degrada, non si rompe. La tabella di lega
(30 squadre) è cachata in memoria per 8 minuti per evitare 30 richieste a ogni render.

### Fonti esterne e quote europee

Le fonti esterne sono **link di approfondimento** e, per StatMuse, un'**API ufficiale opzionale**. Non facciamo
scraping, non ricostruiamo database e non ripubblichiamo contenuti a pagamento.

| Fonte | Uso | Accesso |
| --- | --- | --- |
| [StatMuse API](https://developer.statmuse.com/) | Verifica statistica e dati strutturati; attiva solo con `STATMUSE_API_KEY` | abbonamento StatMuse+ |
| [Basketball Reference](https://www.basketball-reference.com/) | Box score, splits e metriche storiche; link di verifica | gratuito; Stathead per l'accesso strutturato |
| [NBA.com](https://www.nba.com/) | News, calendario e statistiche ufficiali | gratuito |
| [NBA Stats](https://www.nba.com/stats/) | Statistiche tradizionali, advanced e tracking (la voce “NBA CSS” è interpretata come NBA Stats) | gratuito |
| [Spotrac](https://www.spotrac.com/nba/) | Contratti, cap, luxury tax e apron | freemium |
| [Cleaning the Glass](https://cleaningtheglass.com/) | Metriche avanzate ripulite dal garbage time | abbonamento |
| [Databallr WOWY](https://databallr.com/wowy) | Sostituto attivo per on/off e WOWY | gratuito |
| [Bet365 Italia](https://www.bet365.it/) | Verifica manuale della quota e accesso al book | link esterno; nessuna API pubblica |

**StatMuse** è opzionale: se `STATMUSE_API_KEY` è presente, il server interroga l'API ufficiale per una verifica
esterna e la cita come fonte; senza chiave non parte nessuna richiesta. La chiave va messa nell'ambiente locale
(`.env`) e, in produzione, in Sites → Secrets; non deve mai finire nel codice o nel browser. La risposta locale ESPN resta vincolante e,
se i dati divergono, l'analista segnala la discrepanza. L'API è inclusa in StatMuse+ e i termini dichiarano un uso
personale/non commerciale: verifica la licenza prima di usarla in un prodotto commerciale.

**NBA Wowy** non è più raggiungibile nel 2026: il dominio non risolve. Resta citato come riferimento storico; per il
WOWY indichiamo Databallr. Il feed live che alimenta i calcoli resta quello pubblico ESPN. Basketball Reference è
un link di verifica, non un feed automatico. Bet365 non ha un'API pubblica: il pulsante “Apri Bet365” è un link
esterno, non una sincronizzazione di quote. Non piazziamo scommesse e non siamo affiliati al book.

Tutte le quote mostrate nell'app sono **europee (decimali)**, anche se ESPN le fornisce in formato americano. La
conversione avviene in `lib/format.ts`: `+150 → 2.50`, `-110 → 1.91`, `-200 → 1.50`. La quota decimale include la
puntata; EV, probabilità implicita e stake usano lo stesso formato.

### Tipster italiani

La pagina `/fonti` include una selezione di profili pubblici specializzati in basket/NBA: Dunkest Tips, Basket
SuperScommesse, Profeta NBA e Powerr. Non è una classifica ufficiale né una certificazione di rendimento: molti usano
link affiliati, nessun ROI è verificato in modo indipendente e i loro pronostici non entrano nel modello.

## Aggiornamento automatico

- **Pagine ISR**: home, market, picks e leaderboard si rigenerano ogni 60 secondi, le schede dettaglio ogni 30; i dati pesanti (slate, dossier, roster) sono memoizzati in memoria per 1-10 minuti.
- **Sync in tempo reale**: il badge in alto chiama `router.refresh()` ogni 60 secondi, si mette in pausa quando la
  scheda è nascosta, aggiorna subito al ritorno in focus e ha un pulsante per il refresh manuale.
- **Slate automatico**: se oggi non ci sono partite l'app passa a domani, ieri o dopodomani senza intervento.
- **TTL dei dati**: scoreboard 60s · summary partita 45s (quote) · infortuni 5min · notizie 2min · classifiche 5min ·
  statistiche squadra 15min · roster 1h · contratti 6h.
- **Analisi ricalcolate**: proiezioni, EV e value board vengono ricalcolati a ogni render con le quote del momento.

Per un aggiornamento 24/7 senza tenere aperta la scheda serve un deploy: il dev server locale non sopravvive
all'archiviazione del workspace.

## App per telefono e PC

- Layout responsive: griglie che collassano, tabelle scrollabili, header sticky.
- Barra di navigazione inferiore su mobile (Oggi, Notte, Squadre, Giocatori, Insights, Mercato, AI) con safe-area iOS.
- PWA installabile: `public/manifest.webmanifest`, icone 192/512/maskable, service worker network-first con pagina
  `/offline`. Su iOS “Aggiungi a Home”, su Chrome/Edge “Installa app”: si apre in standalone.
- Il service worker non mette mai in cache le pagine dati: se manca la rete mostra solo il fallback offline.

## Pubblicazione

Sito live: **https://site-bc29ea55acfc48fcb13be2479a4aacd4.freebuff.page**

La build Workers usa OpenNext (`sites_prepare_next` → `freebuff-sites-build/manifest.json` → `sites_deploy`).
Anche in produzione le pagine restano dinamiche (`Cache-Control: no-store`).

## Tenere il sito attivo

Il sito gira su Cloudflare Workers: non c'è un server da mantenere acceso, ogni richiesta viene servita on-demand
dall'edge in pochi millisecondi. "Sempre attivo" dipende da tre cose, non da un processo:

- **Quota hosting** — piano gratuito: 100.000 richieste/mese e 10.000/giorno. Se una si esaurisce, la piattaforma mette
  il sito in pausa fino al reset (il pannello Sites mostra lo stato della quota).
- **Deploy** — un deploy fallito non tocca la versione online: resta pubblicata l'ultima build riuscita.
- **Fonte dati** — se ESPN non risponde, le pagine degradano (dati mancanti) ma restano online.

Per sapere subito se qualcosa si rompe, collega un monitor HTTP esterno (UptimeRobot, Better Stack o simile) a:

`https://site-bc29ea55acfc48fcb13be2479a4aacd4.freebuff.page/api/health`

L'endpoint risponde `{"status":"ok"}` senza chiamare ESPN: un check ogni 5 minuti costa ~8.600 richieste/mese, meno del
9% della quota. Non usare un cron interno al Worker per auto-pingarsi: consumerebbe la stessa quota e dimostrerebbe solo
che il Worker sa chiamare sé stesso.

## Analista AI: pipeline

L'analista non è un chatbot che riassume il contesto: è una pipeline deterministica in quattro passi.

1. **Piano** — la domanda viene normalizzata e classificata: metrica (PPG, APG, RPG, SPG, BPG, FG%, 3P%, FT%),
   entità (giocatore, squadra, partita), tipo (dato, classifica, verifica Sì/No, confronto, infortuni, contratti,
   notizie), periodo (stagione, ultime 5, ultima gara, carriera) e bisogno di ricerca web. I follow-up brevi
   (“e chi è secondo?”, “perché?”) ereditano il soggetto della domanda precedente.
2. **Dati** — l'API carica solo i feed necessari: scoreboard, summary, infortuni, statistiche, roster, contratti,
   play-by-play, notizie e, se richiesta, la ricerca web.
3. **Calcoli** — proiezione, probabilità, EV, metriche, percentili, zone di tiro, impatto infortuni e posizione nella
   classifica vengono calcolati dal motore locale.
4. **Verifica** — la risposta viene composta in una struttura fissa. Il provider AI, se presente, riceve anche la
   cronologia recente, i fatti canonici e le evidenze esterne separate (web e StatMuse); può solo riscriverla, non
   cambiare i numeri locali. Se il JSON non è valido o manca un fatto, torna la versione locale. I link Basketball
   Reference sono mostrati come verifica indipendente, non come dati usati.

### Schema della risposta

```json
{
  "headline": "…",
  "direct": "…",
  "sections": [{ "title": "…", "bullets": ["…"] }],
  "followUps": ["…"],
  "confidence": 86,
  "dataUsed": ["quote ESPN", "proiezione modello"],
  "sources": [{ "title": "ESPN", "url": "https://…" }],
  "caveat": "…",
  "intent": "game"
}
```

`sources` contiene le fonti esterne effettivamente usate (ricerca web e/o StatMuse); `references` contiene i link
Basketball Reference per la verifica indipendente e non implica che quei dati siano stati usati. I numeri del motore
locale restano la fonte vincolante; le evidenze esterne vengono tenute separate e citate.

`confidence` è una stima della qualità del campione e della copertura dei dati, non una probabilità di vincita.

## Modello partita

1. **Possessi** = FGA + 0,44·FTA − ORB + TOV.
2. **Rating** per 100 possessi (ORtg/DRtg) da punti fatti/subiti, con shrinkage verso la media di lega e prior di 12 partite.
3. **Aggiustamenti contestuali**: forma L5/L10, split casa/trasferta, riposo, infortuni e notizie ESPN. Ogni correzione è
   piccola, esplicita e mostrata nel dossier; le notizie valgono al massimo ±0,6 punti.
4. **Proiezione** = efficienza incrociata × possessi attesi + vantaggio campo (2,7 punti) + aggiustamenti contestuali.
5. **Ancoraggio al mercato**: la proiezione finale conserva solo il 35% dello scostamento grezzo dalla linea.
6. **Simulazione**: 10.000 partite con ritmo comune, rumore di esecuzione per squadra e seed deterministico basato su
   game ID, punteggio e ritmo. Il risultato produce distribuzione del margine, del totale e probabilità di copertura.
7. **Probabilità**: spread, totale e moneyline usano le frequenze Monte Carlo; il matchup predictor ESPN resta un input
   della proiezione, non un secondo motore di probabilità.
8. **EV** = probabilità simulata × quota decimale − 1, confrontata con la probabilità no-vig del mercato.
9. **Stake** = Kelly frazionato al 20%, tetto al 3% del bankroll. Pick mostrati solo con EV ≥ 3% e edge ≥ 2%.

La simulazione è deterministica: a parità di dati e linea produce gli stessi numeri. “Autonomo” significa che la
pipeline ricalcola tutto da sola a ogni richiesta, non che il modello si allena online o modifica i propri pesi.

## Prestazioni giocatori

Le prop su **punti, rimbalzi, assist e PRA** (punti + rimbalzi + assist) sono stime del modello, non quote del book.
La media stagionale viene aggiustata per i punti concessi dall'avversario e per il ritmo atteso; poi una normale
converte la distanza dalla linea in probabilità. Mostriamo una sola linea per giocatore, solo con probabilità tra 75%
e 84%, almeno 5 gare giocate e nessun infortunio aperto. Il limite superiore evita linee troppo basse (per esempio
“10+ punti” per un giocatore da 19 di media), che sarebbero sicure ma con una quota equa quasi senza valore. Per una
partita la board è limitata a quattro prop; per l'intera giornata a due per partita e sei in totale.

Il feed ESPN disponibile non espone le quote prop. Per questo la card mostra:

- **quota equa** = `1 / probabilità`;
- **quota minima** = `1,03 / probabilità`, cioè il prezzo necessario per un EV del 3%.

Non sono prezzi reali: servono da termine di confronto con il book. Se il book offre una quota superiore alla minima,
il modello stima valore; se offre meno, non c'è edge secondo questa stima. Le prop non entrano nella classifica dei
pick con EV del book e non hanno stake.

La card mostra anche la **proiezione** (la media attesa aggiustata) e il verdetto **“La bet è da fare?”**: sì solo
se la quota reale del book raggiunge la quota minima, no sotto quella soglia. Non è una raccomandazione a giocare a
prescindere dal prezzo.

## Crea la tua bet

La pagina `/builder` unisce quote book e prop giocatori. Si possono scegliere fino a quattro giocate, una sola per
partita: due bet dello stesso match condividono ritmo, infortuni e risultato, quindi non vengono trattate come
indipendenti. Il motore calcola:

- probabilità combinata = prodotto delle probabilità delle singole selezioni;
- quota equa = `1 / probabilità combinata`;
- quota minima = `1,03 / probabilità combinata` per un EV del 3%;
- EV e edge se l'utente inserisce la quota reale del parlay.

Le prop non hanno una quota book nel feed: senza un prezzo inserito dall'utente il builder mostra solo probabilità e
quota minima. La spiegazione “Perché queste giocate” usa i razionali del modello, non inventa notizie. Il pulsante
“Apri Bet365” compare anche sul parlay: è un link esterno, non una quota Bet365 importata.

## Motori AI e ricerca web

Di default risponde il **motore locale deterministico**: ogni frase è calcolata dai dati. I provider AI sono
opzionali e vengono attivati solo dalle rispettive chiavi. La pipeline resta la stessa: il motore locale verifica i
fatti e il provider li riscrive; Perplexity può aggiungere evidenze web con fonti cliccabili.

| Provider | Uso | Variabile chiave | Modello predefinito |
| --- | --- | --- | --- |
| **Claude** (Anthropic) | Sintesi principale in modalità auto | `ANTHROPIC_API_KEY` | `claude-sonnet-4-5` |
| **ChatGPT** (OpenAI) | Sintesi o fallback | `OPENAI_API_KEY` | `gpt-5.6` (`OPENAI_MODEL`/`ANALYST_MODEL`) |
| **Grok** (xAI) | Sintesi o fallback | `XAI_API_KEY` | `grok-4.7` |
| **Perplexity** | Ricerca web e sintesi | `PERPLEXITY_API_KEY` | `sonar-pro` |

```bash
ANALYST_PROVIDER=auto     # auto | claude | chatgpt | grok | perplexity | local
ANTHROPIC_API_KEY=...
ANTHROPIC_MODEL=...       # opzionale
OPENAI_API_KEY=...
OPENAI_BASE_URL=...       # default Freebuff: https://freebuff.com/api/v1/paid; per OpenAI diretto: https://api.openai.com/v1
OPENAI_MODEL=...          # opzionale
XAI_API_KEY=...
XAI_MODEL=...             # opzionale
PERPLEXITY_API_KEY=...
PERPLEXITY_MODEL=...      # opzionale
```

In `auto`, Claude è il primo provider di sintesi, poi ChatGPT, Grok e Perplexity. Perplexity viene usata anche come
livello di ricerca web quando la domanda riguarda notizie, verifiche o fatti recenti. Se nessuna chiave è presente,
l'app non finge di usare un modello: risponde il motore locale. Le fonti web compaiono sotto la risposta e non
modificano i numeri calcolati dal sito.

Per la produzione su Sites, imposta le chiavi in **Sites → Secrets**, non nel repository.

## Sviluppo

```bash
npm run dev        # http://127.0.0.1:3000, ricarica a caldo
npm run build      # build di produzione
npm start          # serve la build di produzione
npm run typecheck
```

Stack: Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4. Grafici in SVG puro, nessuna
dipendenza di charting.

## Limiti

- Il modello non conosce lineup ufficiali, rotazioni o minuti: gli infortuni sono una correzione aggregata e le notizie
  sono headline pubbliche, non voci di spogliatoio verificate.
- La simulazione è deterministica e non impara dai risultati: “autonomo” descrive la pipeline, non un training online.
- Bet365 non espone un'API pubblica: non importiamo né sincronizziamo le sue quote, quindi la quota mostrata va
  verificata manualmente sul sito prima di giocare.
- Le heat map di squadra usano 3 partite, quelle di partita 1: non sono l'intera stagione.
- Il PI squadra è un percentile relativo alla lega: cambia ogni giorno.
- Le quote di spread, totale e moneyline arrivano da un solo provider ESPN per partita, sono mostrate in formato europeo e cambiano continuamente.
- Le quote prop dei giocatori non sono disponibili nel feed: le prestazioni sono stime del modello con quota equa e quota minima, non prezzi del book.
- Le prop usano la media stagionale, non gli ultimi cinque o dieci giochi: forma recente, minuti e rotazioni possono cambiare il risultato.
- Il provider AI opzionale riscrive i fatti: non è una fonte dati e non può correggere un numero sbagliato a monte.
- La ricerca web è disponibile solo con `PERPLEXITY_API_KEY`: senza chiave l'analista usa il feed ESPN e dichiara il limite.
- I modelli predefiniti sono configurabili; i nomi disponibili possono cambiare nel tempo. Verifica il modello attivo nella risposta (`provider` e `model`).
- Le proiezioni sono stime, non garanzie. Gioco vietato ai minori di 18 anni.

## Sito unico EuroLeague + NBA

- `/` e le altre pagine di radice mostrano l'EuroLeague; l'NBA vive sotto `/nba` con il suo strato dati.
- La casella **EuroLeague | NBA** nell'header cambia lega; l'NBA usa una palette blu.
- `/quote-unite` mette in classifica unica le giocate delle due leghe: punteggio 0-100 = 60% probabilità + 40% valore della quota.
- La dashboard dice quando la lega non gioca oggi e indica il prossimo turno.
<!-- deploy -->
