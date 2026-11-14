"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "./ui";

export interface CompareOption {
  id: string;
  label: string;
  sub?: string;
}

export function ComparePicker({
  mode,
  a,
  b,
  teams,
  players,
}: {
  mode: "team" | "player";
  a: string;
  b: string;
  teams?: CompareOption[];
  players?: CompareOption[];
}) {
  const router = useRouter();
  const options = mode === "team" ? teams ?? [] : players ?? [];

  const go = (nextA: string, nextB: string) => {
    router.push(`/compare?mode=${mode}&a=${encodeURIComponent(nextA)}&b=${encodeURIComponent(nextB)}`);
  };

  const change = (side: "a" | "b", value: string) => {
    if (side === "a") go(value, value === b ? a : b);
    else go(value === a ? b : a, value);
  };

  return (
    <div className="mt-4 rounded-2xl border border-white/8 bg-white/[0.02] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/compare?mode=team"
          className={cn(
            "rounded-full px-3 py-1 text-[0.7rem] font-medium transition",
            mode === "team" ? "bg-lime text-[#1b0c02]" : "text-white/55 hover:bg-white/5 hover:text-white",
          )}
        >
          Due squadre
        </Link>
        <Link
          href="/compare?mode=player"
          className={cn(
            "rounded-full px-3 py-1 text-[0.7rem] font-medium transition",
            mode === "player" ? "bg-lime text-[#1b0c02]" : "text-white/55 hover:bg-white/5 hover:text-white",
          )}
        >
          Due giocatori
        </Link>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {(["a", "b"] as const).map((side) => (
          <label key={side} className="block">
            <span className="label">{side === "a" ? "Primo" : "Secondo"}</span>
            <select
              value={side === "a" ? a : b}
              onChange={(e) => change(side, e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#120d08] px-3 py-2 text-[0.75rem] text-white outline-none focus:border-lime/40"
            >
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                  {option.sub ? ` · ${option.sub}` : ""}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className="mt-2 text-[0.55rem] text-white/25">
        Cambia una selezione per aggiornare subito i grafici. Le metriche sono le stesse delle schede squadra e giocatore.
      </p>
    </div>
  );
}
