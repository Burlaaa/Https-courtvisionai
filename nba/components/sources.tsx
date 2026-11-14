import type { DataSource, Tipster } from "@/nba/lib/sources";
import { DATA_SOURCES, ITALIAN_TIPSTERS, SOURCE_DISCLAIMER, TIPSTER_DISCLAIMER } from "@/nba/lib/sources";
import { fmtOdds } from "@/nba/lib/format";
import { Card, Chip, SectionTitle } from "./ui";

const STATUS_TONE: Record<DataSource["status"], "lime" | "cyan" | "amber" | "rose"> = {
  gratis: "lime",
  freemium: "cyan",
  abbonamento: "amber",
  offline: "rose",
};

const external = {
  target: "_blank",
  rel: "noreferrer noopener",
} as const;

function initials(name: string): string {
  return name
    .replace(/[()]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function SourceCard({ source }: { source: DataSource }) {
  return (
    <Card className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="text-sm font-semibold text-white">{source.name}</div>
          <Chip tone={STATUS_TONE[source.status]}>{source.status}</Chip>
        </div>
        <div className="mt-1 text-[0.6rem] uppercase tracking-wider text-fog">{source.category}</div>
        <p className="mt-2 text-[0.7rem] leading-relaxed text-white/50">{source.note}</p>
      </div>
      {source.href ? (
        <a
          href={source.href}
          {...external}
          className="mt-3 inline-block text-[0.68rem] text-lime/80 transition hover:text-lime"
        >
          Apri fonte ↗
        </a>
      ) : (
        <span className="mt-3 text-[0.66rem] text-white/30">Link non più disponibile</span>
      )}
    </Card>
  );
}

export function SourceGrid() {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {DATA_SOURCES.map((source) => (
        <SourceCard key={source.name} source={source} />
      ))}
    </div>
  );
}

function SourceRow({ source }: { source: DataSource }) {
  const name = source.href ? (
    <a href={source.href} {...external} className="font-medium text-white/80 transition hover:text-lime">
      {source.name}
    </a>
  ) : (
    <span className="font-medium text-white/55">{source.name}</span>
  );

  return (
    <li className="flex items-start justify-between gap-3 border-b border-white/5 py-2 last:border-0">
      <div className="min-w-0">
        {name}
        <div className="mt-0.5 text-[0.58rem] text-white/30">{source.category}</div>
      </div>
      <Chip tone={STATUS_TONE[source.status]} className="shrink-0 text-[0.5rem]">
        {source.status}
      </Chip>
    </li>
  );
}

export function SourceLinkList() {
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <div className="label">Fonti dati</div>
        <span className="mono text-[0.55rem] text-white/25">{DATA_SOURCES.length}</span>
      </div>
      <ul className="mt-1.5">
        {DATA_SOURCES.map((source) => (
          <SourceRow key={source.name} source={source} />
        ))}
      </ul>
      <p className="mt-3 border-t border-white/5 pt-2 text-[0.6rem] leading-relaxed text-white/30">{SOURCE_DISCLAIMER}</p>
    </Card>
  );
}

function TipsterCard({ tipster }: { tipster: Tipster }) {
  return (
    <Card className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-lime/20 bg-lime/[0.06] text-[0.72rem] font-bold text-lime">
            {initials(tipster.name)}
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">{tipster.name}</div>
            <div className="mono text-[0.58rem] text-fog">
              {tipster.handle} · {tipster.platform}
            </div>
          </div>
        </div>
        <div className="mt-2 text-[0.6rem] uppercase tracking-wider text-lime/70">{tipster.focus}</div>
        <p className="mt-2 text-[0.7rem] leading-relaxed text-white/50">{tipster.note}</p>
      </div>
      <a
        href={tipster.href}
        {...external}
        className="mt-3 inline-block text-[0.68rem] text-lime/80 transition hover:text-lime"
      >
        Apri profilo ↗
      </a>
    </Card>
  );
}

export function TipsterGrid() {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {ITALIAN_TIPSTERS.map((tipster) => (
        <TipsterCard key={tipster.name} tipster={tipster} />
      ))}
    </div>
  );
}

export function TipsterLinkList() {
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <div className="label">Tipster italiani</div>
        <span className="mono text-[0.55rem] text-white/25">{ITALIAN_TIPSTERS.length}</span>
      </div>
      <ul className="mt-1.5">
        {ITALIAN_TIPSTERS.map((tipster) => (
          <li key={tipster.name} className="border-b border-white/5 py-2 last:border-0">
            <div className="flex items-center justify-between gap-2">
              <a href={tipster.href} {...external} className="truncate text-[0.72rem] font-medium text-white/75 hover:text-lime">
                {tipster.name}
              </a>
              <span className="mono shrink-0 text-[0.55rem] text-white/30">{tipster.platform}</span>
            </div>
            <div className="mt-0.5 text-[0.58rem] text-white/30">{tipster.focus}</div>
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t border-white/5 pt-2 text-[0.6rem] leading-relaxed text-white/30">{TIPSTER_DISCLAIMER}</p>
    </Card>
  );
}

export function OddsExplainer() {
  const examples = [
    { us: 150, label: "+150" },
    { us: -110, label: "-110" },
    { us: -200, label: "-200" },
  ];

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <div className="label">Quote europee</div>
        <Chip tone="lime">decimale</Chip>
      </div>
      <p className="mt-2 text-[0.72rem] leading-relaxed text-white/55">
        Tutte le quote di CourtVision sono europee, cioè decimali. Il numero include la puntata:{" "}
        <span className="text-white/80">2.50</span> su 10€ restituisce 25€, con 15€ di profitto.
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {examples.map((example) => (
          <div key={example.label} className="rounded-xl border border-white/6 bg-white/[0.02] px-2.5 py-2">
            <div className="label text-[0.5rem]">US {example.label}</div>
            <div className="mono mt-1 text-sm font-semibold text-lime">{fmtOdds(example.us)}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-1 border-t border-white/5 pt-2 text-[0.62rem] leading-relaxed text-white/35">
        <p>Quota positiva: 1 + quota US / 100.</p>
        <p>Quota negativa: 1 + 100 / |quota US|.</p>
        <p>Le quote si muovono: verifica sempre il prezzo sul book prima di giocare.</p>
      </div>
    </Card>
  );
}

export function SourcesIntro() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <Card>
        <SectionTitle kicker="Trasparenza" title="Link, non copie" />
        <p className="text-[0.72rem] leading-relaxed text-white/55">
          Le fonti esterne servono a verificare e approfondire. Non estraiamo automaticamente i loro dati: le metriche
          mostrate nell'app sono calcolate dal feed pubblico ESPN.
        </p>
      </Card>
      <Card>
        <SectionTitle kicker="Mercato" title="Un solo formato" />
        <p className="text-[0.72rem] leading-relaxed text-white/55">
          Le quote americane vengono convertite in europee prima di essere mostrate. EV, probabilità implicita e stake
          restano calcolati sulla quota decimale.
        </p>
      </Card>
    </div>
  );
}
