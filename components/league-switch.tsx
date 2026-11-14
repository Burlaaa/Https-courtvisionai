"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const OPTIONS = [
  { id: "eu", label: "EuroLeague", href: "/" },
  { id: "nba", label: "NBA", href: "/nba" },
] as const;

/** Interruttore di lega: cambia dati, pagine e palette restando sullo stesso sito. */
export function LeagueSwitch() {
  const pathname = usePathname() || "/";
  const active = pathname === "/nba" || pathname.startsWith("/nba/") ? "nba" : "eu";

  return (
    <div
      role="tablist"
      aria-label="Scegli la lega"
      className="flex items-center rounded-full border border-white/12 bg-white/5 p-0.5"
    >
      {OPTIONS.map((option) => {
        const isActive = option.id === active;
        return (
          <Link
            key={option.id}
            href={option.href}
            role="tab"
            aria-selected={isActive}
            className={`rounded-full px-2.5 py-1 text-[0.68rem] font-semibold transition ${
              isActive ? "bg-lime text-[#100b02]" : "text-white/55 hover:text-white"
            }`}
          >
            {option.label}
          </Link>
        );
      })}
    </div>
  );
}
