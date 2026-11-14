"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/** Etichetta relativa: immune da fusi orari sbagliati (cloud, VPN, container). */
const freshness = (at: number, now: number) => {
  const mins = Math.floor((now - at) / 60_000);
  if (mins < 1) return "ora";
  if (mins === 1) return "1 min fa";
  if (mins < 60) return `${mins} min fa`;
  const hours = Math.floor(mins / 60);
  return hours === 1 ? "1 h fa" : `${hours} h fa`;
};

const absolute = (at: number) =>
  new Date(at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });

/**
 * Keeps an open tab in sync with the day's slate, odds, injuries and news.
 * Server pages are dynamic, so router.refresh() re-runs the whole data pipeline.
 */
export function LiveBadge({ intervalMs = 60_000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [tick, setTick] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(() => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    setBusy(true);
    router.refresh();
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      setBusy(false);
      setLastSyncAt(Date.now());
    }, 1200);
  }, [router]);

  useEffect(() => {
    setLastSyncAt(Date.now());
    if (paused) return;
    const id = setInterval(refresh, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const label = busy
    ? "sync…"
    : lastSyncAt
      ? `sync ${freshness(lastSyncAt, tick)}`
      : "live";

  return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      if (settle.current) clearTimeout(settle.current);
    };
  }, [intervalMs, paused, refresh]);

  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const label = busy
    ? "sync…"
    : lastSyncAt
      ? `sync ${freshness(lastSyncAt, tick)}`
      : "live";

  return (
    <div className="flex items-center gap-1">
      <button
        onClick={refresh}
        title={`Aggiorna ora · sync automatica ogni ${Math.round(intervalMs / 1000)} secondi${
          lastSyncAt ? ` · ultimo aggiornamento ${absolute(lastSyncAt)}` : ""
        }`}
        aria-label="Aggiorna i dati"
        className="chip border-lime/30 bg-lime/10 text-lime transition hover:bg-lime/20"
      >
        <span className={`h-1.5 w-1.5 rounded-full bg-lime ${busy ? "animate-ping" : "live-dot"}`} />
        <span className="mono">{label}</span>
      </button>
      <button
        onClick={() => setPaused((p) => !p)}
        title={paused ? "Riattiva aggiornamento automatico" : "Sospendi aggiornamento automatico"}
        aria-label={paused ? "Riattiva aggiornamento automatico" : "Sospendi aggiornamento automatico"}
        className="hidden h-6 w-6 items-center justify-center rounded-full border border-white/10 text-[0.55rem] text-white/40 transition hover:border-white/25 hover:text-white sm:flex"
      >
        {paused ? "▶" : "❚❚"}
      </button>
    </div>
  );
}
