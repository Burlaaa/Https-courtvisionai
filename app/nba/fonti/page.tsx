import Link from "next/link";
import { SourceGrid, TipsterGrid, OddsExplainer } from "@/nba/components/sources";
import { SOURCE_DISCLAIMER, TIPSTER_DISCLAIMER } from "@/nba/lib/sources";
import { Callout, Card, Chip, SectionTitle } from "@/nba/components/ui";

export const metadata = {
  title: "Fonti e metodo · CourtVision AI",
  description:
    "Fonti NBA consultate, conversione delle quote in formato europeo e profili pubblici di tipster italiani.",
};

export default function SourcesPage() {
  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label">Fonti &amp; metodo</div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">Da dove arrivano i numeri</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">
            Dati live ESPN per i calcoli, simulazioni Monte Carlo, StatMuse API opzionale per la verifica e link alle
            fonti NBA per approfondire. Quote sempre in formato europeo, nessuno scraping di siti proprietari o a
            pagamento.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip tone="lime">quote europee</Chip>
          <Chip tone="violet">10.000 simulazioni</Chip>
          <Chip tone="neutral">link, non copie</Chip>
          <Chip tone="neutral">18+</Chip>
        </div>
      </div>

      <section id="dati" className="mt-9 scroll-mt-28">
        <SectionTitle
          kicker="Dati"
          title="Fonti consultabili"
          hint="ESPN alimenta i calcoli. StatMuse è un'API di verifica opzionale, attiva solo con chiave configurata; Basketball Reference, NBA.com, NBA Stats, Spotrac e Cleaning the Glass restano link di approfondimento."
        />
        <SourceGrid />
      </section>

      <section id="quote" className="mt-10 scroll-mt-28">
        <SectionTitle
          kicker="Mercato"
          title="Quote europee, non americane"
          hint="Le quote americane di ESPN vengono convertite in decimali prima di ogni calcolo e prima di ogni visualizzazione."
        />
        <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
          <OddsExplainer />
          <Card>
            <div className="label">Perché cambia la lettura</div>
            <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
              <li>
                <span className="text-lime">1.91</span> significa che 10€ restituiscono 19,10€: la puntata è inclusa.
              </li>
              <li>
                Il formato americano <span className="mono text-white/75">-110</span> diventa <span className="mono text-lime">1.91</span>;{" "}
                <span className="mono text-white/75">+150</span> diventa <span className="mono text-lime">2.50</span>.
              </li>
              <li>Probabilità implicita, EV e stake usano la stessa quota decimale, senza conversioni a metà strada.</li>
              <li>Il book può mostrare un altro formato: confronta sempre lo stesso mercato e lo stesso momento.</li>
            </ul>
          </Card>
        </div>
      </section>

      <section id="simulazione" className="mt-10 scroll-mt-28">
        <SectionTitle
          kicker="Motore autonomo"
          title="Come il modello arriva alla giocata"
          hint="La pipeline è deterministica e ricalcolabile: non è una scatola nera e non impara online dai risultati."
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <div className="label">Cosa entra nel modello</div>
            <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
              <li>• Rating offensivo e difensivo per 100 possessi, ritmo e infortuni con quota di punti recente.</li>
              <li>• Forma delle ultime 5 e 10 partite, split casa/trasferta e giorni di riposo.</li>
              <li>• Notizie ESPN associate alle due squadre: il tono è una correzione massima di ±0,6 punti.</li>
              <li>• Ancoraggio prudente alla linea di mercato, poi 10.000 simulazioni con seed deterministico.</li>
              <li>• Spread, totale e moneyline usano le frequenze simulate, non una normale applicata a mano.</li>
            </ul>
          </Card>
          <Card>
            <div className="label">Cosa non fa</div>
            <ul className="mt-2 space-y-2 text-[0.72rem] leading-relaxed text-white/55">
              <li>• Non conosce lineup ufficiali, rotazioni o minuti: gli infortuni sono una correzione aggregata.</li>
              <li>• Non verifica le voci di spogliatoio: legge headline e descrizioni pubbliche, non fonti interne.</li>
              <li>• Non è self-learning: “autonomo” significa che la pipeline gira da sola, non che si allena online.</li>
              <li>• Non importa quote Bet365 e non piazza scommesse: il pulsante apre solo il book.</li>
              <li>• Non garantisce il risultato: una probabilità alta resta una probabilità, non una certezza.</li>
            </ul>
          </Card>
        </div>
        <div className="mt-3">
          <Callout tone="cyan">
            La simulazione non sostituisce il mercato: serve a stimare la distribuzione degli esiti. Se il prezzo non è
            abbastanza generoso, la scelta corretta è non giocare.
          </Callout>
        </div>
      </section>

      <section id="tipster" className="mt-10 scroll-mt-28">
        <SectionTitle
          kicker="Community"
          title="Tipster italiani da conoscere"
          hint="Una selezione di profili pubblici specializzati in basket/NBA. Non è una classifica ufficiale e non è una certificazione di rendimento."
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
              StatMuse viene interrogata solo tramite la sua API ufficiale, se la chiave è configurata. I link a
              Basketball Reference, NBA.com, Spotrac e Cleaning the Glass servono per la verifica umana: non
              ricostruiamo i loro database né ripubblichiamo le loro metriche.
            </p>
          </Card>
          <Card>
            <div className="label">NBA Wowy</div>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-white/50">
              NBA Wowy non è più raggiungibile. Per le combinazioni on/off indichiamo Databallr WOWY come sostituto
              attivo, senza usarlo come feed automatico.
            </p>
          </Card>
          <Card>
            <div className="label">Bet365</div>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-white/50">
              Bet365 non espone un&apos;API pubblica. Il pulsante &quot;Apri Bet365&quot; è un link esterno: non importiamo,
              sincronizziamo o inventiamo le sue quote. La quota mostrata arriva dal feed ESPN e va verificata sul sito.
            </p>
          </Card>
          <Card>
            <div className="label">Gioco responsabile</div>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-white/50">
              Le quote non sono promesse di vincita. EV positivo non significa profitto garantito: definisci un bankroll,
              evita di inseguire le perdite e non puntare più di quanto puoi permetterti di perdere.
            </p>
          </Card>
        </div>
        <div className="mt-3">
          <Callout tone="neutral">{SOURCE_DISCLAIMER}</Callout>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/nba/market" className="btn">
          Value board →
        </Link>
        <Link href="/nba/analyst" className="btn">
          Analista AI →
        </Link>
      </div>
    </main>
  );
}
