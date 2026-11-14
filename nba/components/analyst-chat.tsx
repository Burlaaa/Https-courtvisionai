"use client";

import { useEffect, useRef, useState } from "react";
import type { AnalystAnswer } from "@/nba/lib/analyst-engine";
import { Chip } from "./ui";

interface Msg {
  role: "user" | "assistant";
  text: string;
  engine?: string;
  provider?: string;
  model?: string;
  structured?: AnalystAnswer;
}

const PROVIDER_LABEL: Record<string, string> = {
  anthropic: "Claude",
  openai: "ChatGPT",
  xai: "Grok",
  perplexity: "Perplexity",
  local: "motore locale",
};

const providerName = (provider?: string) => PROVIDER_LABEL[provider ?? "local"] ?? "motore locale";

const DEFAULT_PROMPTS = [
  "Qual è la migliore bet di oggi?",
  "Cosa consigli di scommettere oggi e perché?",
  "Trae Young guida la lega in APG?",
  "Chi è fuori per infortunio stasera?",
  "Confronta Denver e Oklahoma City",
  "Come sta giocando Victor Wembanyama?",
  "Chi ha la miglior difesa della lega?",
];

export function AnalystChat({
  gameId,
  gameLabel,
  suggestions,
}: {
  gameId?: string;
  gameLabel?: string;
  suggestions?: string[];
}) {
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      text:
        "Sono CourtVision AI. Prima riconosco la domanda e calcolo i fatti sui dati NBA live, poi rispondo con numeri, evidenze e fonti. Se è configurata la ricerca web, verifico anche le notizie recenti.\n\n" +
        (gameLabel
          ? `Contesto attivo: ${gameLabel}. Chiedimi proiezione, chiavi tattiche, infortuni, tiri o mercato.`
          : "Chiedimi di una partita, di una squadra, di un giocatore o di una giocata specifica. Puoi anche contestare un dato: “Trae Young guida la lega in APG?”."),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [engine, setEngine] = useState<string>("local");
  const [provider, setProvider] = useState<string>("local");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  async function send(raw?: string) {
    const question = (raw ?? input).trim();
    if (!question || loading) return;
    setInput("");
    const history = messages
      .filter((message) => message.text.trim())
      .slice(-6)
      .map((message) => ({ role: message.role, text: message.text.slice(0, 800) }));
    setMessages((m) => [...m, { role: "user", text: question }]);
    setLoading(true);
    try {
      const res = await fetch("/nba/api/analyst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, gameId, history }),
      });
      const data = await res.json();
      setEngine(data.engine ?? "local");
      setProvider(data.provider ?? "local");
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          text: data.answer ?? "Non sono riuscito a completare l'analisi.",
          engine: data.engine,
          provider: data.provider,
          model: data.model,
          structured: data.structured,
        },
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: "Errore di rete: il feed non ha risposto. Riprova tra qualche secondo." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const prompts = suggestions?.length ? suggestions : DEFAULT_PROMPTS;

  return (
    <div className="card flex h-[calc(100vh-13rem)] min-h-[520px] flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-lime text-[#0a0d06]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 19V5m16 14V5M4 12h16" strokeLinecap="round" />
              <circle cx="12" cy="17" r="2.2" />
            </svg>
          </span>
          <div>
            <div className="text-[0.8rem] font-semibold text-white">Analista AI</div>
            <div className="mono text-[0.58rem] text-fog">
              {engine === "llm"
                ? `${providerName(provider)} · fatti verificati`
                : "motore analitico · dati live"}
            </div>
          </div>
        </div>
        <Chip tone="lime">
          <span className="live-dot h-1.5 w-1.5 rounded-full bg-lime" />
          online
        </Chip>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((m, i) => {
          const isLast = i === messages.length - 1;
          return (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <div
                className={
                  m.role === "user"
                    ? "max-w-[85%] rounded-2xl rounded-br-md bg-lime px-3.5 py-2.5 text-[0.8rem] leading-relaxed text-[#0a0d06]"
                    : "max-w-[94%] rounded-2xl rounded-bl-md border border-white/8 bg-white/[0.035] px-3.5 py-3 text-[0.78rem] leading-relaxed text-white/80"
                }
              >
                {m.structured ? (
                  <div>
                    <div className="text-[0.88rem] font-semibold leading-snug text-white">{m.structured.headline}</div>
                    <p className="mt-1.5 text-[0.78rem] leading-relaxed text-white/85">{m.structured.direct}</p>

                    <div className="mt-3 space-y-2.5">
                      {m.structured.sections.map((section) => (
                        <div key={section.title}>
                          <div className="label">{section.title}</div>
                          <ul className="mt-1 space-y-1">
                            {section.bullets.map((bullet, j) => (
                              <li key={j} className="flex gap-2 text-[0.73rem] leading-relaxed text-white/60">
                                <span className="mt-[0.42rem] h-1 w-1 shrink-0 rounded-full bg-lime/60" />
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>

                    {m.structured.dataUsed.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {m.structured.dataUsed.map((source) => (
                          <span
                            key={source}
                            className="rounded-full border border-white/8 bg-white/[0.02] px-2 py-0.5 text-[0.55rem] uppercase tracking-wider text-white/35"
                          >
                            {source}
                          </span>
                        ))}
                      </div>
                    )}

                    {m.structured.sources && m.structured.sources.length > 0 && (
                      <div className="mt-3 border-t border-white/5 pt-2">
                        <div className="label">Fonti esterne</div>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {m.structured.sources.map((source) => (
                            <a
                              key={source.url}
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="max-w-full truncate rounded-full border border-cyan/20 bg-cyan/[0.04] px-2 py-0.5 text-[0.58rem] text-cyan/80 transition hover:border-cyan/40 hover:text-cyan"
                            >
                              {source.title}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {m.structured.references && m.structured.references.length > 0 && (
                      <div className="mt-3 border-t border-white/5 pt-2">
                        <div className="label">Verifica indipendente</div>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {m.structured.references.map((source) => (
                            <a
                              key={source.url}
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="max-w-full truncate rounded-full border border-white/10 bg-white/[0.02] px-2 py-0.5 text-[0.58rem] text-white/55 transition hover:border-white/20 hover:text-white/80"
                            >
                              {source.title}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {m.structured.caveat && (
                      <p className="mt-2 text-[0.63rem] leading-relaxed text-amber/65">{m.structured.caveat}</p>
                    )}

                    {isLast && m.structured.followUps.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/5 pt-2.5">
                        {m.structured.followUps.map((followUp) => (
                          <button
                            key={followUp}
                            onClick={() => send(followUp)}
                            disabled={loading}
                            className="rounded-full border border-lime/20 bg-lime/[0.04] px-2.5 py-1 text-left text-[0.62rem] text-lime/80 transition hover:border-lime/40 hover:text-lime disabled:opacity-40"
                          >
                            {followUp}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-1.5 text-[0.55rem] uppercase tracking-wider text-white/25">
                      <span>
                        {m.engine === "llm"
                          ? `${providerName(m.provider)} su fatti verificati`
                          : "calcolato dal motore analitico"}
                      </span>
                      <span className="mono">confidenza {m.structured.confidence}/100</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="whitespace-pre-wrap">{m.text}</div>
                    {m.role === "assistant" && m.engine && (
                      <div className="mt-2 border-t border-white/5 pt-1.5 text-[0.55rem] uppercase tracking-wider text-white/25">
                        {m.engine === "llm"
                          ? `${providerName(m.provider)} su dati live`
                          : "calcolato dal motore analitico"}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-white/8 bg-white/[0.035] px-4 py-3">
              <div className="flex gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-lime [animation-delay:0ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-lime [animation-delay:120ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-lime [animation-delay:240ms]" />
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-white/8 px-3 pt-2.5">
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {prompts.map((p) => (
            <button
              key={p}
              onClick={() => send(p)}
              disabled={loading}
              className="whitespace-nowrap rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[0.65rem] text-white/60 transition hover:border-lime/30 hover:text-lime disabled:opacity-40"
            >
              {p}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-end gap-2 pb-3"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="Chiedi di una partita, di una squadra, di un giocatore o verifica un dato…"
            className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-[0.8rem] text-white outline-none placeholder:text-white/25 focus:border-lime/40"
          />
          <button type="submit" disabled={loading || !input.trim()} className="btn btn-primary h-[42px] px-4 disabled:opacity-40">
            Invia
          </button>
        </form>
      </div>
    </div>
  );
}
