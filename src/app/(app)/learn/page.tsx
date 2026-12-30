"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Bookmark, BookmarkCheck, ExternalLink, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { useApp } from "@/components/Providers";
import { Card, RichText, Spinner, inputCls } from "@/components/ui";
import { api, fmtDate, useFetch } from "@/lib/client";
import { useT } from "@/lib/useT";

type Res = {
  id: string; slug: string; category: string; titleEn: string; titleTe: string; summaryEn: string; summaryTe: string; bodyEn: string; bodyTe: string;
  tags: string[]; source: string; sourceUrl: string; reviewedOn: string; bookmarked: boolean;
};
const CATS = ["all", "disease", "symptoms", "prevention", "nutrition", "exercise", "mental", "lifestyle", "faq"];

function LearnInner() {
  const t = useT();
  const { lang } = useApp();
  const sp = useSearchParams();
  const { data, loading, setData } = useFetch<{ items: Res[]; recommended: string[] }>("/api/resources");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(sp.get("cat") ?? "all");
  const [onlyMarks, setOnlyMarks] = useState(false);
  const [open, setOpen] = useState<Res | null>(null);

  useEffect(() => {
    const slug = sp.get("open");
    if (slug && data) setOpen(data.items.find((r) => r.slug === slug) ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.items ?? []).filter((r) => {
      if (cat !== "all" && r.category !== cat) return false;
      if (onlyMarks && !r.bookmarked) return false;
      if (!needle) return true;
      // search both languages so either script finds the article
      return `${r.titleEn} ${r.titleTe} ${r.summaryEn} ${r.summaryTe} ${r.bodyEn} ${r.bodyTe} ${r.tags.join(" ")}`.toLowerCase().includes(needle);
    });
  }, [data, q, cat, onlyMarks]);

  async function toggle(r: Res) {
    const res = await api<{ bookmarked: boolean }>("/api/resources/bookmark", { body: { resourceId: r.id } });
    setData((d) => d && { ...d, items: d.items.map((x) => (x.id === r.id ? { ...x, bookmarked: res.bookmarked } : x)) });
    setOpen((o) => (o && o.id === r.id ? { ...o, bookmarked: res.bookmarked } : o));
  }
  const title = (r: Res) => (lang === "te" ? r.titleTe : r.titleEn);
  const summary = (r: Res) => (lang === "te" ? r.summaryTe : r.summaryEn);
  const recommended = (data?.items ?? []).filter((r) => data?.recommended.includes(r.id));

  if (loading) return <Spinner className="mx-auto mt-20 h-8 w-8 text-electric" />;
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-navy-900">{t("learn.title")}</h1><p className="text-sm text-slate-600">{t("learn.subtitle")}</p></div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("learn.search")} aria-label={t("learn.search")} className={`${inputCls} pl-9`} /></div>
        <button onClick={() => setOnlyMarks(!onlyMarks)} aria-pressed={onlyMarks} className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold ${onlyMarks ? "border-electric bg-electric text-white" : "border-slate-300 bg-white text-slate-700"}`}><Bookmark className="h-4 w-4" /> {t("learn.bookmarks")}</button>
      </div>
      <div className="flex flex-wrap gap-2" role="group">
        {CATS.map((c) => <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${cat === c ? "border-navy-900 bg-navy-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-navy-900"}`}>{t(`learn.cat_${c}`)}</button>)}
      </div>

      {recommended.length > 0 && cat === "all" && !q && !onlyMarks && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-navy-900"><Sparkles className="h-4 w-4 text-electric" /> {t("learn.forYou")}</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{recommended.map((r) => <button key={r.id} onClick={() => setOpen(r)} className="rounded-2xl border-2 border-blue-200 bg-blue-50/50 p-4 text-left hover:border-electric"><p className="font-semibold text-slate-900">{title(r)}</p><p className="mt-1 line-clamp-2 text-xs text-slate-600">{summary(r)}</p></button>)}</div>
        </section>
      )}

      {filtered.length === 0 ? <Card className="py-12 text-center text-slate-500">{t("learn.noResults")}</Card> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => (
            <Card key={r.id} className="flex flex-col !p-0">
              <button onClick={() => setOpen(r)} className="flex-1 p-5 text-left">
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-electric">{t(`learn.cat_${r.category}`)}</span>
                <h3 className="mt-3 font-semibold leading-snug text-slate-900">{title(r)}</h3>
                <p className="mt-1.5 line-clamp-3 text-sm text-slate-600">{summary(r)}</p>
              </button>
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                <span className="flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> {r.source.split("(")[0].trim()}</span>
                <button onClick={() => toggle(r)} aria-pressed={r.bookmarked} aria-label={r.bookmarked ? t("learn.removeBookmark") : t("learn.bookmark")} className={r.bookmarked ? "text-electric" : "text-slate-400 hover:text-electric"}>{r.bookmarked ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}</button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title(open)} onClick={() => setOpen(null)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold uppercase text-electric">{t(`learn.cat_${open.category}`)}</span><h2 className="mt-2 text-xl font-bold text-navy-900">{title(open)}</h2></div>
              <button onClick={() => setOpen(null)} aria-label={t("common.close")} className="rounded-lg p-1.5 hover:bg-slate-100"><X /></button>
            </div>
            <RichText text={lang === "te" ? open.bodyTe : open.bodyEn} className="mt-4 text-sm text-slate-700" />
            <div className="mt-5 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
              <p className="flex items-center gap-1.5 font-semibold text-slate-800"><ShieldCheck className="h-4 w-4 text-emerald-600" /> {t("learn.source")}: {open.source}</p>
              <p className="mt-1">{t("learn.reviewedOn", { date: fmtDate(open.reviewedOn, lang) })}</p>
              <p className="mt-1">{t("learn.reviewNote")}</p>
              <a href={open.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 font-semibold text-electric hover:underline">{t("learn.openSource")} <ExternalLink className="h-3.5 w-3.5" /></a>
            </div>
            <div className="mt-4 flex justify-end">
              <button onClick={() => toggle(open)} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">{open.bookmarked ? <BookmarkCheck className="h-4 w-4 text-electric" /> : <Bookmark className="h-4 w-4" />}{open.bookmarked ? t("learn.removeBookmark") : t("learn.bookmark")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LearnPage() {
  return <Suspense fallback={<Spinner className="mx-auto mt-20 h-8 w-8 text-electric" />}><LearnInner /></Suspense>;
}
