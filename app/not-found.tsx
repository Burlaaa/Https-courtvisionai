import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-2xl items-center px-5 py-16">
      <div className="card w-full p-8 text-center">
        <p className="mono text-xs uppercase tracking-[0.2em] text-lime">404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">Questa pagina non esiste</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/55">
          Il giocatore o la partita potrebbero non essere più nel feed EuroLeague (taglio, trade o dato rimosso). Riparti
          dalla lista aggiornata: i link validi sono sempre quelli dentro l&apos;app.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/" className="btn btn-primary">
            Dashboard
          </Link>
          <Link href="/players" className="btn">
            Giocatori
          </Link>
          <Link href="/teams" className="btn">
            Squadre
          </Link>
          <Link href="/analyst" className="btn">
            Analista AI
          </Link>
        </div>
      </div>
    </main>
  );
}
