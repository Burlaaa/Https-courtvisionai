"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { PlayerIndexEntry } from "@/nba/lib/player";
import { fmtSalary } from "@/nba/lib/format";
import { Chip, TeamLogo } from "./ui";

type SortKey = "salary" | "name" | "age" | "experience";

export function PlayerExplorer({ players }: { players: PlayerIndexEntry[] }) {
  const [query, setQuery] = useState("");
  const [team, setTeam] = useState("all");
  const [sort, setSort] = useState<SortKey>("salary");

  const teams = useMemo(
    () => [...new Map(players.map((p) => [p.teamAbbr, p.teamName])).entries()].sort((a, b) => a[0].localeCompare(b[0])),
    [players],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = players.filter((p) => {
      if (team !== "all" && p.teamAbbr !== team) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.teamName.toLowerCase().includes(q) || (p.position ?? "").toLowerCase().includes(q);
    });
    return filtered.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "age") return (a.age ?? 99) - (b.age ?? 99);
      if (sort === "experience") return (b.experience ?? 0) - (a.experience ?? 0);
      return (b.salary ?? 0) - (a.salary ?? 0);
    });
  }, [players, query, team, sort]);

  const shown = rows.slice(0, 80);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cerca un giocatore, una squadra, un ruolo…"
          className="h-9 min-w-[220px] flex-1 rounded-lg border border-white/10 bg-black/30 px-3 text-[0.8rem] text-white outline-none placeholder:text-white/25 focus:border-lime/40"
        />
        <select
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          className="h-9 rounded-lg border border-white/10 bg-black/30 px-2 text-[0.75rem] text-white/80 outline-none focus:border-lime/40"
        >
          <option value="all">Tutte le squadre</option>
          {teams.map(([abbr, name]) => (
            <option key={abbr} value={abbr}>
              {abbr} — {name}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="h-9 rounded-lg border border-white/10 bg-black/30 px-2 text-[0.75rem] text-white/80 outline-none focus:border-lime/40"
        >
          <option value="salary">Ordina per salario</option>
          <option value="name">Ordina per nome</option>
          <option value="age">Ordina per età</option>
          <option value="experience">Ordina per esperienza</option>
        </select>
        <Chip tone="neutral">{rows.length} giocatori</Chip>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead>
            <tr className="border-b border-white/8 text-[0.58rem] uppercase tracking-wider text-fog">
              <th className="px-2 py-2 font-medium">Giocatore</th>
              <th className="px-2 py-2 font-medium">Squadra</th>
              <th className="px-2 py-2 font-medium">Ruolo</th>
              <th className="px-2 py-2 text-right font-medium">Età</th>
              <th className="px-2 py-2 text-right font-medium">NBA</th>
              <th className="px-2 py-2 text-right font-medium">Salario</th>
              <th className="px-2 py-2 text-right font-medium">Anni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {shown.map((p) => (
              <tr key={p.id} className="transition hover:bg-white/[0.02]">
                <td className="px-2 py-2">
                  <Link href={`/nba/player/${p.id}`} className="flex items-center gap-2">
                    <TeamLogo src={p.headshot} alt={p.name} size={24} />
                    <span className="text-[0.78rem] font-medium text-white hover:text-lime">{p.name}</span>
                  </Link>
                </td>
                <td className="px-2 py-2">
                  <span className="flex items-center gap-1.5">
                    <TeamLogo src={p.teamLogo} alt={p.teamAbbr} size={16} />
                    <span className="mono text-[0.66rem] text-fog">{p.teamAbbr}</span>
                  </span>
                </td>
                <td className="mono px-2 py-2 text-[0.66rem] text-white/60">{p.position ?? "—"}</td>
                <td className="mono px-2 py-2 text-right text-[0.68rem] text-white/60">{p.age ?? "—"}</td>
                <td className="mono px-2 py-2 text-right text-[0.68rem] text-white/60">{p.experience ?? "—"}</td>
                <td className="mono px-2 py-2 text-right text-[0.72rem] font-semibold text-lime">{fmtSalary(p.salary)}</td>
                <td className="mono px-2 py-2 text-right text-[0.68rem] text-white/60">{p.yearsRemaining ?? "—"}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={7} className="px-2 py-10 text-center text-[0.78rem] text-fog">
                  Nessun giocatore trovato con questi filtri.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length > shown.length && (
        <div className="mt-2 text-[0.62rem] text-white/30">
          Mostrati {shown.length} di {rows.length}. Affina la ricerca per vedere gli altri.
        </div>
      )}
    </div>
  );
}
