"use client";
import { Fragment, useId, type ReactNode } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, CheckCircle2, Info, Languages, Loader2 } from "lucide-react";
import { useApp } from "@/components/Providers";
import { useT } from "@/lib/useT";

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-electric px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60";
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60";
export const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-electric focus:outline-none focus:ring-2 focus:ring-electric/30 disabled:bg-slate-100";
export const cardCls = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${cardCls} ${className}`}>{children}</div>;
}

export function Spinner({ className = "" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function Logo({ dark = false, href = "/" }: { dark?: boolean; href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-bold tracking-tight" aria-label="HealthAI">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-electric to-cyan-glow text-white shadow-lg shadow-blue-500/30">
        <Activity className="h-5 w-5" />
      </span>
      <span className={`text-xl ${dark ? "text-white" : "text-navy-900"}`}>
        Health<span className="text-cyan-glow">AI</span>
      </span>
    </Link>
  );
}

export function LangSwitcher({ dark = false }: { dark?: boolean }) {
  const { lang, setLang } = useApp();
  const t = useT();
  return (
    <div
      role="group"
      aria-label={t("common.language")}
      className={`flex items-center gap-1 rounded-xl border p-1 text-sm ${dark ? "border-white/20 bg-white/5 text-white" : "border-slate-300 bg-white text-slate-800"}`}
    >
      <Languages className="ml-1.5 h-4 w-4 opacity-70" aria-hidden />
      {(["en", "te"] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`rounded-lg px-2.5 py-1 font-medium transition ${lang === l ? "bg-electric text-white" : dark ? "hover:bg-white/10" : "hover:bg-slate-100"}`}
        >
          {l === "en" ? "English" : "తెలుగు"}
        </button>
      ))}
    </div>
  );
}

export function Field({
  label, tip, error, required, optional, hint, children, htmlFor,
}: {
  label: string; tip?: string; error?: string; required?: boolean; optional?: boolean; hint?: string; children: ReactNode; htmlFor?: string;
}) {
  const tipId = useId();
  const t = useT();
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5">
        <label htmlFor={htmlFor} className="text-sm font-medium text-slate-800">
          {label}
          {required && <span className="ml-0.5 text-red-500" aria-hidden>*</span>}
        </label>
        {optional && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">{t("common.optional")}</span>}
        {tip && (
          <span className="group relative">
            <button type="button" aria-describedby={tipId} aria-label={`${label}: info`} className="text-slate-400 hover:text-electric">
              <Info className="h-4 w-4" />
            </button>
            <span
              id={tipId}
              role="tooltip"
              className="pointer-events-none invisible absolute left-1/2 top-6 z-30 w-64 -translate-x-1/2 rounded-lg bg-navy-900 p-3 text-xs leading-relaxed text-white opacity-0 shadow-xl transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
            >
              {tip}
            </span>
          </span>
        )}
      </div>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
          <AlertTriangle className="h-3.5 w-3.5" /> {error}
        </p>
      )}
    </div>
  );
}

export function Alert({ kind = "info", children }: { kind?: "info" | "error" | "success" | "warn"; children: ReactNode }) {
  const styles = {
    info: "border-blue-200 bg-blue-50 text-blue-900",
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    warn: "border-amber-200 bg-amber-50 text-amber-900",
  }[kind];
  const Icon = { info: Info, error: AlertTriangle, success: CheckCircle2, warn: AlertTriangle }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`flex gap-2.5 rounded-xl border p-3 text-sm ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 break-words">{children}</div>
    </div>
  );
}

export const RISK_STYLE = {
  low: { bg: "bg-emerald-100", text: "text-emerald-800", bar: "#10b981", ring: "ring-emerald-200" },
  moderate: { bg: "bg-amber-100", text: "text-amber-800", bar: "#f59e0b", ring: "ring-amber-200" },
  high: { bg: "bg-red-100", text: "text-red-800", bar: "#ef4444", ring: "ring-red-200" },
} as const;

export function RiskBadge({ category }: { category: "low" | "moderate" | "high" }) {
  const t = useT();
  const s = RISK_STYLE[category];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${s.bg} ${s.text}`}>{t(`risk.${category}`)}</span>;
}

/** Linear risk scale with Low / Moderate / High zones and a marker at the calibrated probability. */
export function RiskScale({ probability, low, high }: { probability: number; low: number; high: number }) {
  const t = useT();
  const pct = Math.min(100, Math.max(0, probability * 100));
  return (
    <div>
      <div className="relative h-4 w-full overflow-hidden rounded-full">
        <div className="absolute inset-y-0 left-0 bg-emerald-400" style={{ width: `${low * 100}%` }} />
        <div className="absolute inset-y-0 bg-amber-400" style={{ left: `${low * 100}%`, width: `${(high - low) * 100}%` }} />
        <div className="absolute inset-y-0 right-0 bg-red-400" style={{ left: `${high * 100}%` }} />
      </div>
      <div className="relative h-6">
        <div className="absolute -top-5 -translate-x-1/2" style={{ left: `${pct}%` }} aria-hidden>
          <div className="mx-auto h-6 w-1 rounded bg-navy-900" />
        </div>
      </div>
      <div className="flex justify-between text-xs text-slate-500">
        <span>{t("risk.low")} (&lt;{Math.round(low * 100)}%)</span>
        <span>{t("risk.moderate")}</span>
        <span>{t("risk.high")} (≥{Math.round(high * 100)}%)</span>
      </div>
    </div>
  );
}

/** Minimal safe renderer: paragraphs, "- " bullets, **bold**, _italic_. No raw HTML is ever injected. */
export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("_") && part.endsWith("_") && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
      return <Fragment key={i}>{part}</Fragment>;
    });
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(<ul key={`u${blocks.length}`}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>);
      list = [];
    }
  };
  for (const line of text.split("\n")) {
    if (/^\s*[-*]\s+/.test(line)) list.push(line.replace(/^\s*[-*]\s+/, ""));
    else {
      flush();
      if (line.trim()) blocks.push(<p key={`p${blocks.length}`}>{inline(line)}</p>);
    }
  }
  flush();
  return <div className={`prose-health ${className}`}>{blocks}</div>;
}
