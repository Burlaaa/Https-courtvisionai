import Link from "next/link";

export const dynamic = "force-static";

export const metadata = { title: "Offline · CourtVision AI" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center px-5 py-16">
      <div className="card w-full p-8 text-center">
        <p className="mono text-xs uppercase tracking-[0.2em] text-lime">Connessione assente</p>
        <h1 className="display mt-3 text-3xl font-semibold">Sei offline</h1>
        <p className="mt-3 text-sm text-white/60">
          CourtVision ha bisogno di rete per leggere partite, statistiche e notizie aggiornate. Riprova quando la
          connessione torna disponibile.
        </p>
        <Link href="/" className="btn btn-primary mt-6">
          Riprova
        </Link>
      </div>
    </main>
  );
}
