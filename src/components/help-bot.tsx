"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { LifeBuoy, Mic, Send, Volume2, VolumeX, X } from "lucide-react";
import { api } from "@/lib/client";
import { useApp } from "@/lib/store";
import { HELPERS, HELP_MAX_QUESTION, helperFor, type HelpTurn } from "@/lib/help-bot";
import type { PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

const PLAN_TONE: Record<PlanId, string> = {
  free: "from-sky-300 to-mint-400",
  creator: "from-mint-300 to-mint-500",
  pro: "from-violet-300 to-violet-500",
  unlimited: "from-gold-300 to-gold-400",
};

/** Shows links written as [words](/page) as real links inside the app, and **bold** as plain text. */
function Rich({ text, onGo }: { text: string; onGo: () => void }) {
  const parts = text.replace(/\*\*(.+?)\*\*/g, "$1").split(/(\[[^\]]+\]\(\/[^)\s]*\))/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[([^\]]+)\]\((\/[^)\s]*)\)$/);
        if (m) return <Link key={i} href={m[2]} onClick={onGo} className="font-semibold text-mint-300 underline underline-offset-2 hover:text-white">{m[1]}</Link>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

/** Reads text out loud with the browser's own voice (no credits, nothing sent anywhere). */
function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*\*/g, ""));
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
  return true;
}

type Recognition = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void };
const recognitionCtor = (): (new () => Recognition) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/**
 * The Help button and chat. Every plan has its own helper (Sunny, Cam, Max, Ace) who knows what that plan includes
 * and answers in short, plain words. People can talk instead of typing and have answers read out loud.
 */
export function HelpBot() {
  const { status } = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState<HelpTurn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const [listening, setListening] = useState(false);
  const [preview, setPreview] = useState<PlanId | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const rec = useRef<Recognition | null>(null);

  const isAdmin = status?.me.user.role === "admin";
  const helper = preview ? HELPERS[preview] : helperFor(status?.me.plan.id);

  useEffect(() => {
    setReadAloud(localStorage.getItem("vueio-help-read") === "1");
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat, busy, open]);
  // A different helper starts a new chat.
  useEffect(() => setChat([]), [helper.plan]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!status) return null;

  const ask = async (q: string) => {
    const question = q.trim().slice(0, HELP_MAX_QUESTION);
    if (!question || busy) return;
    const history = chat;
    setChat([...history, { from: "you", text: question }]);
    setText("");
    setBusy(true);
    try {
      const r = await api<{ answer: string; note?: string }>("/api/help", { body: { question, history, page: path, plan: preview ?? undefined } });
      const answer = r.note ? `${r.note}\n\n${r.answer}` : r.answer;
      setChat((c) => [...c, { from: "helper", text: answer }]);
      if (readAloud) speak(answer);
    } catch (e) {
      setChat((c) => [...c, { from: "helper", text: `Sorry, I couldn't answer just now (${(e as Error).message}). Please try again in a minute.` }]);
    } finally {
      setBusy(false);
    }
  };

  const toggleRead = () => {
    const v = !readAloud;
    setReadAloud(v);
    localStorage.setItem("vueio-help-read", v ? "1" : "0");
    if (!v && "speechSynthesis" in window) window.speechSynthesis.cancel();
  };

  const Rec = recognitionCtor();
  const listen = () => {
    if (!Rec) return;
    if (listening) return rec.current?.stop();
    const r = new Rec();
    r.lang = navigator.language || "en-US";
    r.interimResults = false;
    r.onresult = (e) => {
      const said = Array.from(e.results).map((x) => x[0]?.transcript ?? "").join(" ").trim();
      if (said) void ask(said);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close help" : `Get help from ${helper.name}`}
        className="focus-ring fixed bottom-[calc(env(safe-area-inset-bottom)+76px)] right-3 z-[55] flex items-center gap-2 rounded-full bg-gradient-to-r from-mint-300 to-mint-500 py-2.5 pl-3 pr-4 text-[14px] font-semibold text-ink-950 shadow-glow transition-transform hover:scale-[1.03] lg:bottom-5 lg:right-5"
      >
        {open ? <X className="h-5 w-5" /> : <LifeBuoy className="h-5 w-5" />}
        {open ? "Close" : "Help"}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`${helper.name}, ${helper.title}`}
          className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+132px)] top-[calc(env(safe-area-inset-top)+72px)] z-[55] flex animate-rise flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-900/95 shadow-2xl backdrop-blur-xl sm:left-auto sm:w-[400px] lg:bottom-20 lg:right-5 lg:top-auto lg:h-[min(640px,calc(100vh-7rem))]"
        >
          <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3">
            <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br text-[17px] font-bold text-ink-950", PLAN_TONE[helper.plan])} aria-hidden>
              {helper.name[0]}
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-[15px] font-semibold text-white">{helper.name}</div>
              <div className="truncate text-[12px] text-white/60">{helper.title}</div>
            </div>
            <button onClick={toggleRead} className={cn("focus-ring rounded-lg p-2", readAloud ? "bg-mint-400/15 text-mint-300" : "text-white/55 hover:text-white")} aria-pressed={readAloud} title={readAloud ? "Stop reading answers out loud" : "Read answers out loud"} aria-label="Read answers out loud">
              {readAloud ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-2 text-[12px] text-white/60">
              Try as:
              {(Object.keys(HELPERS) as PlanId[]).map((id) => (
                <button key={id} onClick={() => setPreview(id === status.me.plan.id ? null : id)} className={cn("rounded-full px-2 py-0.5 capitalize ring-1", helper.plan === id ? "bg-white/10 text-white ring-white/20" : "ring-white/10 hover:text-white")}>
                  {id}
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-[15px] leading-relaxed" aria-live="polite">
            <Bubble from="helper">
              {helper.greeting}
              <button onClick={() => speak(helper.greeting)} className="ml-1 inline-flex align-middle text-white/60 hover:text-white" aria-label="Read this out loud">
                <Volume2 className="h-4 w-4" />
              </button>
            </Bubble>
            {chat.length === 0 && (
              <div className="flex flex-col gap-2 pt-1">
                {helper.suggestions.map((s) => (
                  <button key={s} onClick={() => ask(s)} className="focus-ring rounded-xl bg-white/[0.04] px-3 py-2.5 text-left text-[14px] text-white/85 ring-1 ring-white/10 hover:bg-white/[0.08]">
                    {s}
                  </button>
                ))}
              </div>
            )}
            {chat.map((t, i) => (
              <Bubble key={i} from={t.from}>
                <Rich text={t.text} onGo={() => setOpen(false)} />
                {t.from === "helper" && (
                  <button onClick={() => speak(t.text)} className="ml-1 inline-flex align-middle text-white/60 hover:text-white" aria-label="Read this out loud">
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </Bubble>
            ))}
            {busy && <Bubble from="helper"><span className="inline-flex gap-1" aria-label={`${helper.name} is typing`}><Dot /><Dot d="150ms" /><Dot d="300ms" /></span></Bubble>}
            <div ref={end} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(text);
            }}
            className="flex items-end gap-2 border-t border-white/[0.07] p-3"
          >
            {Rec && (
              <button type="button" onClick={listen} className={cn("focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1", listening ? "animate-pulse bg-red-500/20 text-red-200 ring-red-400/40" : "bg-white/[0.04] text-white/75 ring-white/10 hover:text-white")} aria-label={listening ? "Stop listening" : "Talk instead of typing"} title="Talk instead of typing">
                <Mic className="h-5 w-5" />
              </button>
            )}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void ask(text);
                }
              }}
              rows={1}
              maxLength={HELP_MAX_QUESTION}
              placeholder={listening ? "Listening…" : "Ask in your own words…"}
              aria-label={`Ask ${helper.name} a question`}
              className="focus-ring max-h-28 min-h-11 flex-1 resize-none rounded-xl bg-white/[0.05] px-3 py-2.5 text-[15px] text-white placeholder:text-white/55 ring-1 ring-white/10"
            />
            <button type="submit" disabled={busy || !text.trim()} className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-mint-400 text-ink-950 disabled:opacity-40" aria-label="Send">
              <Send className="h-5 w-5" />
            </button>
          </form>
          <p className="px-4 pb-2 text-center text-[11px] text-white/55">Help is free. It never uses your credits.</p>
        </div>
      )}
    </>
  );
}

function Bubble({ from, children }: { from: HelpTurn["from"]; children: React.ReactNode }) {
  return (
    <div className={cn("flex", from === "you" ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5", from === "you" ? "rounded-br-md bg-mint-400 text-ink-950" : "rounded-bl-md bg-white/[0.06] text-white/90 ring-1 ring-white/[0.06]")}>{children}</div>
    </div>
  );
}

const Dot = ({ d = "0ms" }: { d?: string }) => <span className="h-2 w-2 animate-bounce rounded-full bg-white/60" style={{ animationDelay: d }} />;
