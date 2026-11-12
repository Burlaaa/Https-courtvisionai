"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const clock = () =>
  new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });

/**
 * Keeps an open tab in sync with the day's slate, odds, injuries and news.
 * Server pages are dynamic, so router.refresh() re-runs the whole data pipeline.
 */
export function LiveBadge({ intervalMs = 60_000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [lastSync, setLastSync] = useState("");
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
      setLastSync(clock());
    }, 1200);
  }, [router]);

  useEffect(() => {
    setLastSync(clock());
    if (paused) return;
    const id = setInterval(refresh, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      if (settle.current) clearTimeout(settle.current);
    };
  }, [intervalMs, paused, refresh]);

  return (
    <div className="flex items-center gap-1">
      <button
        onClick={refresh}
        title={`Aggiorna ora · sync automatica ogni ${Math.round(intervalMs / 1000)} secondi`}
        aria-label="Aggiorna i dati"
        className="chip border-lime/30 bg-lime/10 text-lime transition hover:bg-lime/20"
      >
        <span className={`h-1.5 w-1.5 rounded-full bg-lime ${busy ? "animate-ping" : "live-dot"}`} />
        <span className="mono">{busy ? "sync…" : lastSync ? `sync ${lastSync}` : "live"}</span>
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
