"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BookOpen, ExternalLink, Mic, MicOff, Send, Trash2, Volume2, VolumeX, Bot, User } from "lucide-react";
import { useApp } from "@/components/Providers";
import { Alert, RichText, Spinner } from "@/components/ui";
import { ClientApiError, api, errText } from "@/lib/client";
import { useT } from "@/lib/useT";

type Meta = {
  mode?: "llm" | "knowledge_base"; emergency?: boolean; followUps?: string[]; lang?: "en" | "te"; llmError?: boolean;
  sources?: { title: string; url: string; source: string; slug: string }[];
};
type Msg = { id: string; role: "user" | "assistant"; content: string; meta?: Meta | null };

type SpeechRec = {
  lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null;
};
type SpeechRecCtor = new () => SpeechRec;

function plain(text: string) {
  return text.replace(/\*\*/g, "").replace(/_([^_]+)_/g, "$1").replace(/^\s*[-*]\s+/gm, "");
}

function Typewriter({ text, onDone }: { text: string; onDone: () => void }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= text.length) { onDone(); return; }
    const step = Math.max(2, Math.ceil(text.length / 160));
    const id = setTimeout(() => setN((v) => Math.min(text.length, v + step)), 16);
    return () => clearTimeout(id);
  }, [n, text, onDone]);
  return <RichText text={text.slice(0, n)} />;
}

export default function ChatPanel({
  kind = "assistant", compact = false, suggestions, autoSpeak = false, onSpeaking, prefill, className = "",
}: {
  kind?: "assistant" | "consultation"; compact?: boolean; suggestions: string[]; autoSpeak?: boolean; onSpeaking?: (s: boolean) => void; prefill?: { text: string; n: number }; className?: string;
}) {
  const t = useT();
  const { lang } = useApp();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<"auto" | "en" | "te">("auto");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [animatingId, setAnimatingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(autoSpeak);
  const endRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SpeechRec | null>(null);

  useEffect(() => {
    api<{ messages: Msg[] }>(`/api/chat?kind=${kind}`).then((r) => setMessages(r.messages)).catch(() => {}).finally(() => setLoading(false));
  }, [kind]);
  useEffect(() => { if (prefill) setInput(prefill.text); }, [prefill]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, sending, animatingId]);

  const speak = useCallback((m: Msg) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) { setError(t("chat.ttsUnsupported")); return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(plain(m.content));
    const l = m.meta?.lang ?? lang;
    u.lang = l === "te" ? "te-IN" : "en-IN";
    const v = window.speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(l));
    if (v) u.voice = v;
    u.onstart = () => { setSpeakingId(m.id); onSpeaking?.(true); };
    u.onend = u.onerror = () => { setSpeakingId(null); onSpeaking?.(false); };
    window.speechSynthesis.speak(u);
  }, [lang, onSpeaking, t]);

  function stopSpeak() {
    window.speechSynthesis?.cancel();
    setSpeakingId(null);
    onSpeaking?.(false);
  }

  async function send(text: string) {
    const msg = text.trim();
    if (!msg || sending) return;
    setError(null); setInput(""); setSending(true);
    setMessages((m) => [...m, { id: `tmp-${Date.now()}`, role: "user", content: msg }]);
    try {
      const r = await api<{ message: Msg }>("/api/chat", { body: { message: msg, mode, kind } });
      setMessages((m) => [...m, r.message]);
      setAnimatingId(r.message.id);
      if (voiceOn) speak(r.message);
    } catch (e) {
      setError(e instanceof ClientApiError && e.code !== "server_error" ? errText(t, e.code) : t("chat.error"));
    }
    setSending(false);
  }

  async function clear() {
    if (!confirm(t("chat.clearConfirm"))) return;
    stopSpeak();
    await api(`/api/chat?kind=${kind}`, { method: "DELETE" }).catch(() => {});
    setMessages([]);
  }

  function toggleMic() {
    const w = window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) { setError(t("chat.micUnsupported")); return; }
    if (listening) { recRef.current?.stop(); return; }
    const rec = new Ctor();
    rec.lang = (mode === "auto" ? lang : mode) === "te" ? "te-IN" : "en-IN";
    rec.interimResults = false; rec.continuous = false;
    rec.onresult = (e) => setInput((p) => `${p} ${e.results[0][0].transcript}`.trim());
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const showSuggestions = messages.length === 0 || !compact;

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
        <div role="group" aria-label={t("common.language")} className="flex gap-1 rounded-lg bg-slate-100 p-0.5 text-xs">
          {([["auto", "chat.langAuto"], ["en", "chat.langEn"], ["te", "chat.langTe"]] as const).map(([m, k]) => (
            <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={`rounded-md px-2.5 py-1 font-medium ${mode === m ? "bg-white text-electric shadow" : "text-slate-600"}`}>{t(k)}</button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => { setVoiceOn(!voiceOn); if (voiceOn) stopSpeak(); }} aria-pressed={voiceOn} title={t("chat.listen")} className={`rounded-lg p-2 ${voiceOn ? "bg-blue-50 text-electric" : "text-slate-500 hover:bg-slate-100"}`}>
            {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}<span className="sr-only">{t("chat.listen")}</span>
          </button>
          <button onClick={clear} disabled={!messages.length} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40" title={t("chat.clear")}><Trash2 className="h-4 w-4" /><span className="sr-only">{t("chat.clear")}</span></button>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-live="polite">
        {loading && <Spinner className="mx-auto h-5 w-5 text-slate-400" />}
        {!loading && messages.length === 0 && (
          <div className="rounded-2xl bg-blue-50 p-4 text-sm text-slate-700"><Bot className="mb-2 h-5 w-5 text-electric" />{t("chat.welcome")}</div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
            <span className={`mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full ${m.role === "user" ? "bg-navy-800 text-white" : "bg-gradient-to-br from-electric to-cyan-glow text-white"}`}>
              {m.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
            </span>
            <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${m.role === "user" ? "rounded-tr-sm bg-electric text-white" : "rounded-tl-sm border border-slate-200 bg-white text-slate-800 shadow-sm"}`}>
              {m.role === "assistant" && m.meta?.emergency && (
                <div className="mb-2 flex items-center gap-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"><AlertTriangle className="h-4 w-4" /> {t("chat.emergency")}</div>
              )}
              {m.role === "assistant" && m.id === animatingId ? <Typewriter text={m.content} onDone={() => setAnimatingId(null)} /> : m.role === "assistant" ? <RichText text={m.content} /> : <p className="whitespace-pre-wrap">{m.content}</p>}
              {m.role === "assistant" && m.id !== animatingId && (
                <>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className={`rounded-full px-2 py-0.5 ${m.meta?.mode === "llm" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                      {m.meta?.mode === "llm" ? t("chat.llmMode") : m.meta?.llmError ? t("chat.kbFallback") : t("chat.kbMode")}
                    </span>
                    <button onClick={() => (speakingId === m.id ? stopSpeak() : speak(m))} className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2 py-0.5 hover:bg-slate-50">
                      {speakingId === m.id ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}{speakingId === m.id ? t("chat.stopListen") : t("chat.listen")}
                    </button>
                  </div>
                  {m.meta?.sources && m.meta.sources.length > 0 && (
                    <div className="mt-3 border-t border-slate-100 pt-2">
                      <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><BookOpen className="h-3 w-3" /> {t("chat.sources")}</p>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {m.meta.sources.map((s) => (
                          <a key={s.slug} href={s.url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs hover:border-electric">
                            <span className="line-clamp-2 font-medium text-slate-800">{s.title}</span>
                            <span className="mt-0.5 flex items-center gap-1 text-slate-500"><ExternalLink className="h-3 w-3" /> <span className="truncate">{s.source}</span></span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-slate-500" role="status">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-electric to-cyan-glow text-white"><Bot className="h-4 w-4" /></span>
            <span className="flex gap-1 rounded-2xl border border-slate-200 bg-white px-3 py-3">{[0, 1, 2].map((i) => <span key={i} className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" style={{ animationDelay: `${i * 0.18}s` }} />)}</span>
            {t("chat.thinking")}
          </div>
        )}
        {lastAssistant?.meta?.followUps && !sending && animatingId === null && messages[messages.length - 1]?.role === "assistant" && (
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-500">{t("chat.followUp")}</p>
            <div className="flex flex-wrap gap-2">{lastAssistant.meta.followUps.map((q) => <button key={q} onClick={() => send(q)} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-left text-xs text-blue-800 hover:bg-blue-100">{q}</button>)}</div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-slate-200 p-3">
        {error && <div className="mb-2"><Alert kind="error">{error}</Alert></div>}
        {showSuggestions && messages.length === 0 && (
          <div className="mb-3">
            <p className="mb-1.5 text-xs font-semibold text-slate-500">{t("chat.suggested")}</p>
            <div className="flex flex-wrap gap-2">{suggestions.map((q) => <button key={q} onClick={() => send(q)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-left text-xs text-slate-700 hover:border-electric hover:text-electric">{q}</button>)}</div>
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-end gap-2">
          <button type="button" onClick={toggleMic} aria-pressed={listening} title={listening ? t("chat.micStop") : t("chat.mic")} className={`rounded-xl p-2.5 ${listening ? "animate-pulse bg-red-100 text-red-600" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
            {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}<span className="sr-only">{t("chat.mic")}</span>
          </button>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }} rows={1} maxLength={1500} placeholder={t("chat.placeholder")} aria-label={t("chat.placeholder")} className="max-h-28 min-h-[44px] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-electric focus:outline-none focus:ring-2 focus:ring-electric/30" />
          <button disabled={sending || !input.trim()} className="rounded-xl bg-electric p-2.5 text-white hover:bg-blue-600 disabled:opacity-50" aria-label={t("chat.send")}><Send className="h-5 w-5" /></button>
        </form>
        <p className="mt-2 text-center text-[11px] text-slate-500">{t("chat.disclaimer")} <Link href="/emergency" className="font-medium text-red-600 underline">{t("nav.emergency")}</Link></p>
      </div>
    </div>
  );
}
