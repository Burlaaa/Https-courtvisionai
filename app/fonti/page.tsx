import Link from "next/link";
import { SourceGrid, TipsterGrid, SourceLinkList } from "@/components/sources";
import { SOURCE_DISCLAIMER, TIPSTER_DISCLAIMER } from "@/lib/sources";
import { Callout, Card, Chip, SectionTitle } from "@/components/ui";

export const metadata = {
  title: "Fonti e metodo · CourtVision AI",
  description:
    "Le fonti statistiche EuroLeague consultate, il metodo del modello e la differenza tra quota equa e quota del book.",
};

export default function SourcesPage() {
  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Fonti &amp; metodo</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Da dove arrivano i numeri</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Le API pubbliche ufficiali di EuroLeague Basketball alimentano i calcoli, il feed Eurohoops alimenta le
            notizie, i siti statistici EuroLeague servono a verificare. Nessuno scraping di siti proprietari o a
            pagamento.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip tone="lime">dati ufficiali</Chip>
          <Chip tone="violet">10.000 simulazioni</Chip>
          <Chip tone="neutral">link, non copie</Chip>
          <Chip tone="neutral">18+</Chip>
        </div>
      </div>

      <section id="dati" className="mt-9 scroll-mt-28">
        <SectionTitle
          kicker="Dati"
          title="Fonti consultabili"
          hint="EuroLeague Basketball e il suo hub statistico alimentano i calcoli; Eurohoops alimenta le notizie. RealGM, BasketNews, Eurobasket, Proballers, Flashscore, Sofascore e 3StepsBasket sono link di verifica e approfondimento."
        />
        <SourceGrid />
      </section>

      <section id="quote" className="mt-10 scroll-mt-28">
        <SectionTitle
          kicker="Quote"
          title="Quote eque, non quote del book"
          hint="Nessun feed pubblico espone le quote EuroLeague: il sito non inventa prezzi né margini."
        />
        <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="label">Quota equa</div>
              <Chip tone="lime">1 / probabilità</Chip>
            </div>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-white/55">
              Se il modello stima il 62%, la quota equa è <span className="mono text-white/85">1 / 0,62 = 1,61</span>. È
              il prezzo a cui una scommessa sarebbe neutra, senza il margine dell&apos;operatore.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[0.5, 0.62, 0.75].map((p) => (
                <div key={p} className="rounded-xl border border-white/6 bg-white/[0.02] px-2.5 py-2">
                  <div className="label text-[0.5rem]">prob. {Math.round(p * 100)}%</div>
                  <div className="mono mt-1 text-sm font-semibold text-lime">{(1 / p).toFixed(2)}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1 border-t border-white/5 pt-2 text-[0.62rem] leading-relaxed text-white/35">
              <p>La quota equa include la puntata: 1,61 su 10€ restituisce 16,10€.</p>
              <p>Il book aggiunge un margine: per questo il prezzo reale è quasi sempre più basso.</p>
              <p>Se il book paga sopra la quota equa, la giocata ha valore secondo il modello.</p>
            </div>
          </Card>
          <Card>
            <div className="label">Perché non mostriamo le quote reali</div>
            <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
              <li>• EuroLeague Basketball non pubblica un feed delle quote.</li>
              <li>• Gli operatori italiani non espongono API aperte e i loro termini vietano lo scraping.</li>
              <li>• Mostrare un prezzo finto sarebbe peggio che non mostrarlo.</li>
              <li>• Nel builder puoi inserire la quota reale del book: il motore calcola EV ed edge su quel prezzo.</li>
              <li>• Le quote eque sono un riferimento di valore, non una raccomandazione di gioco.</li>
            </ul>
          </Card>
        </div>
      </section>

      <section id="simulazione" className="mt-10 scroll-mt-28">
        <SectionTitle
          kicker="Motore autonomo"
          title="Come il modello arriva alla probabilità"
          hint="La pipeline è deterministica e ricalcolabile: non è una scatola nera e non impara online dai risultati."
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <div className="label">Cosa entra nel modello</div>
            <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
              <li>• Rating offensivo e difensivo per 100 possessi calcolati dalle statistiche ufficiali di squadra.</li>
              <li>• Forma delle ultime 5 e 10 partite, split casa/trasferta e giorni di riposo.</li>
              <li>• Notizie Eurohoops associate alle due squadre: correzione massima di ±0,6 punti.</li>
              <li>• Infortuni solo quando la fonte pubblica li riporta: la lega non ha un injury report strutturato.</li>
              <li>• 10.000 simulazioni Monte Carlo con seed deterministico, poi probabilità di vittoria, spread e totale.</li>
            </ul>
          </Card>
          <Card>
            <div className="label">Cosa non fa</div>
            <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
              <li>• Non inventa quote, salari o infortuni che non sono in una fonte pubblica.</li>
              <li>• Non conosce lineup ufficiali, rotazioni o minuti giocati al tip-off.</li>
              <li>• Non è self-learning: “autonomo” significa che la pipeline gira da sola.</li>
              <li>• Non piazza scommesse e non è affiliato ad alcun operatore.</li>
              <li>• Non garantisce il risultato: una probabilità alta resta una probabilità.</li>
            </ul>
          </Card>
        </div>
        <div className="mt-3">
          <Callout tone="cyan">
            La simulazione non sostituisce il mercato: serve a stimare la distribuzione degli esiti. Se il prezzo non è
            abbastanza generoso rispetto alla quota equa, la scelta corretta è non giocare.
          </Callout>
        </div>
      </section>

      <section id="tipster" className="mt-10 scroll-mt-28">
        <SectionTitle
          kicker="Community"
          title="Profili italiani da conoscere"
          hint="Una selezione di profili pubblici che seguono il basket europeo. Non è una classifica ufficiale e non è una certificazione di rendimento."
        />
        <TipsterGrid />
        <div className="mt-3">
          <Callout tone="amber">{TIPSTER_DISCLAIMER}</Callout>
        </div>
      </section>

      <section id="trasparenza" className="mt-10 scroll-mt-28">
        <SectionTitle kicker="Trasparenza" title="Cosa facciamo e cosa non facciamo" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <div className="label">Niente scraping</div>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-white/50">
              Usiamo le API pubbliche di EuroLeague e il feed RSS di Eurohoops. Gli altri siti sono link di verifica: non
              ricostruiamo i loro database né ripubblichiamo le loro metriche.
            </p>
          </Card>
          <Card>
            <div className="label">Notizie</div>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-white/50">
              Le headline arrivano da Eurohoops con link all&apos;articolo originale. Il tono delle notizie è un
              aggiustamento massimo di ±0,6 punti, mai un fatto usato come dato statistico.
            </p>
          </Card>
          <Card>
            <div className="label">Dati non pubblici</div>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-white/50">
              Salari e infortuni non sono pubblicati in modo strutturato dalla lega: le sezioni restano dichiaratamente
              vuote, senza stime presentate come dati ufficiali.
            </p>
          </Card>
          <Card>
            <div className="label">Gioco responsabile</div>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-white/50">
              Una quota equa non è una promessa di vincita. Definisci un bankroll, evita di inseguire le perdite e non
              puntare più di quanto puoi permetterti di perdere.
            </p>
          </Card>
        </div>
        <div className="mt-3">
          <Callout tone="neutral">{SOURCE_DISCLAIMER}</Callout>
        </div>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="label">Elenco rapido</div>
          <div className="mt-2">
            <SourceLinkList />
          </div>
        </Card>
        <Card>
          <div className="label">Dati live dell&apos;app</div>
          <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
            <li>• Calendario, risultati e parziali: <span className="mono text-white/70">api-live.euroleague.net v2</span>.</li>
            <li>• Box score e roster: <span className="mono text-white/70">/games/{"{code}"}/stats</span> e <span className="mono text-white/70">/people</span>.</li>
            <li>• Play-by-play e coordinate dei tiri: <span className="mono text-white/70">live.euroleague.net/api</span>.</li>
            <li>• Medie di squadra e giocatore: <span className="mono text-white/70">v3/statistics</span>.</li>
            <li>• Notizie: feed RSS Eurohoops.</li>
          </ul>
        </Card>
      </section>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/market" className="btn">
          Probabilità e quote eque →
        </Link>
        <Link href="/analyst" className="btn">
          Analista AI →
        </Link>
      </div>
    </main>
  );
}
