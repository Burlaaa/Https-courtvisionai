import Link from "next/link";
import { Chip } from "./ui";
import { LiveBadge } from "./live-badge";
import { LeagueSwitch } from "./league-switch";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/notte", label: "Notte" },
  { href: "/teams", label: "Squadre" },
  { href: "/players", label: "Giocatori" },
  { href: "/insights", label: "Insights" },
  { href: "/compare", label: "Confronta" },
  { href: "/market", label: "Probabilità" },
  { href: "/quote-unite", label: "Quote unite" },
  { href: "/picks", label: "Migliori" },
  { href: "/builder", label: "Multipla" },
  { href: "/analyst", label: "Analista AI" },
];

export function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/8 bg-[#0a0705]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-5">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-lime text-[#1b0c02]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 4v16M21 4v16M3 12h18" strokeLinecap="round" />
              <circle cx="12" cy="17.5" r="2.6" />
              <path d="M6.5 8.5h11" strokeLinecap="round" />
            </svg>
          </span>
          <span className="leading-none">
            <span className="block text-[0.95rem] font-bold tracking-tight text-white">CourtVision</span>
            <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-lime">EuroLeague AI</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-full px-3 py-1.5 text-[0.78rem] font-medium text-white/65 transition hover:bg-white/6 hover:text-white"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <LeagueSwitch />
          <LiveBadge />
          <Chip tone="neutral" className="hidden sm:inline-flex">
            EuroLeague 2026-27
          </Chip>
        </div>
      </div>
    </header>
  );
}
