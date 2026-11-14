"use client";

import { useState } from "react";
import { cn } from "./ui";

export function Bet365Button({
  href,
  label,
  gameLabel,
  odds,
  compact = false,
  note = false,
}: {
  href: string;
  label: string;
  gameLabel?: string;
  odds?: string;
  compact?: boolean;
  note?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const text = `${gameLabel ? `${gameLabel} — ` : ""}${label}${odds ? ` @ ${odds}` : ""}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", !compact && "mt-3")}>
      <a
        href={href}
        target="_blank"
        rel="nofollow noopener noreferrer"
        className="rounded-lg border border-amber/30 bg-amber/[0.06] px-2.5 py-1.5 text-[0.64rem] font-semibold text-amber transition hover:bg-amber/10"
      >
        Apri Bet365 ↗
      </a>
      {!compact && (
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-1.5 text-[0.62rem] text-white/55 transition hover:border-white/20 hover:text-white"
        >
          {copied ? "Copiata" : "Copia giocata"}
        </button>
      )}
      {note && (
        <p className="basis-full text-[0.58rem] leading-relaxed text-white/30">
          Apre Bet365 in una nuova scheda. La quota mostrata viene dal feed, non da Bet365: verifica sempre il prezzo
          nel book prima di giocare.
        </p>
      )}
    </div>
  );
}
