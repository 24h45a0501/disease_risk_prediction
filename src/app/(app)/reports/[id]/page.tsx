"use client";
import { useRef, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Download, Printer, RotateCcw, Trash2, TrendingDown, TrendingUp, Minus, CheckCircle2, ShieldAlert } from "lucide-react";
import dynamic from "next/dynamic";
import { useMe } from "@/components/AppShell";
import { useApp } from "@/components/Providers";
import { Alert, Card, RISK_STYLE, RiskBadge, RiskScale, Spinner, btnDanger, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { CATEGORY_VALIDATION, THRESHOLDS, TYPICAL, paramStatus } from "@/lib/health";
import { api, fmtDate, useFetch, type AssessmentItem } from "@/lib/client";
import { useT } from "@/lib/useT";
import { FIELDS } from "@/ml/features";

const ReportView = dynamic(() => import("@/components/ReportView"), { ssr: false });

export default function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useT();
  const router = useRouter();
  const { lang } = useApp();
  const { me } = useMe();
  const { data, error, loading } = useFetch<AssessmentItem>(`/api/assessments/${id}`);
  const { data: list } = useFetch<{ items: AssessmentItem[] }>("/api/assessments");
  const [reportLang, setReportLang] = useState<"en" | "te">(lang);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  if (loading) return <Spinner className="mx-auto mt-20 h-8 w-8 text-electric" />;
  if (error || !data) return <Alert kind="error">{t("result.notFound")}</Alert>;

  const r = data.result;
  const pct = Math.round(r.probability * 100);
  const style = RISK_STYLE[r.riskCategory];
  const sorted = [...(list?.items ?? [])].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  const idx = sorted.findIndex((x) => x.id === id);
  const prev = idx > 0 ? sorted[idx - 1] : null;
  const delta = prev ? (r.probability - prev.result.probability) * 100 : null;
  const rate = Math.round((CATEGORY_VALIDATION.find((c) => c.category === r.riskCategory)?.observedPositiveRate ?? 0) * 100);
  const maxC = Math.max(...r.contributions.map((c) => Math.abs(c.contribution)), 0.0001);
  const gender = data.inputs.gender;

  async function downloadPdf() {
    if (!reportRef.current) return;
    setPdfBusy(true); setPdfError(false);
    try {
      const [{ toJpeg }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
      const node = reportRef.current;
      await new Promise((res) => setTimeout(res, 300)); // allow the report (and fonts) to render
      const png = await toJpeg(node, { pixelRatio: 2, quality: 0.92, backgroundColor: "#ffffff", skipFonts: true });
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = png; });
      const pdf = new jsPDF({ unit: "mm", format: "a4" });
      const w = 210, pageH = 297;
      const h = (img.height * w) / img.width;
      let y = 0;
      pdf.addImage(png, "JPEG", 0, y, w, h);
      while (h + y > pageH) {
        y -= pageH;
        pdf.addPage();
        pdf.addImage(png, "JPEG", 0, y, w, h);
        if (y < -h) break;
      }
      pdf.save(`HealthAI-report-${reportLang}-${new Date(data!.createdAt).toISOString().slice(0, 10)}.pdf`);
    } catch (e) {
      console.error(e);
      setPdfError(true);
    }
    setPdfBusy(false);
  }
  async function remove() {
    if (!confirm(t("common.confirmDelete"))) return;
    await api(`/api/assessments/${id}`, { method: "DELETE" });
    router.push("/reports");
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t("result.title")}</h1>
          <p className="text-sm text-slate-500">{fmtDate(data.createdAt, lang, true)} · <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> {t("result.saved")}</span></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={reportLang} onChange={(e) => setReportLang(e.target.value as "en" | "te")} aria-label={t("result.reportLang")} className={`${inputCls} !w-auto`}>
            <option value="en">PDF: English</option><option value="te">PDF: తెలుగు</option>
          </select>
          <button onClick={downloadPdf} disabled={pdfBusy} className={btnPrimary}>{pdfBusy ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} {t("result.downloadPdf")}</button>
          <button onClick={() => window.print()} className={btnSecondary}><Printer className="h-4 w-4" /> {t("result.printReport")}</button>
          <Link href="/assessment" className={btnSecondary}><RotateCcw className="h-4 w-4" /> {t("result.retake")}</Link>
          <button onClick={remove} className={btnDanger} aria-label={t("common.delete")}><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>
      {pdfError && <Alert kind="error">{t("result.pdfFailed")}</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className={`lg:col-span-2 ring-2 ${style.ring}`}>
          <div className="flex flex-wrap items-center gap-6">
            <div className="text-center">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{t("risk.label")}</p>
              <p className="mt-1 text-4xl font-extrabold" style={{ color: style.bar }}>{t(`risk.${r.riskCategory}`)}</p>
              <p className="mt-1 text-sm text-slate-600">{t("risk.probability")}: <b className="text-slate-900">{pct}%</b></p>
            </div>
            <div className="min-w-[220px] flex-1">
              <RiskScale probability={r.probability} low={THRESHOLDS.low} high={THRESHOLDS.high} />
            </div>
          </div>
          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{t(`risk.${r.riskCategory}Text`)}</p>
          {delta !== null && prev && (
            <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
              {Math.abs(delta) < 0.5 ? <Minus className="h-4 w-4" /> : delta > 0 ? <TrendingUp className="h-4 w-4 text-amber-600" /> : <TrendingDown className="h-4 w-4 text-emerald-600" />}
              {t("result.compare")} ({fmtDate(prev.createdAt, lang)}): <b>{delta > 0 ? "+" : ""}{delta.toFixed(1)} pp</b>
              <span className="text-xs text-slate-400">— {t("reports.changeNote")}</span>
            </p>
          )}
          {gender && gender !== "female" && <div className="mt-3"><Alert kind="warn">{t("assess.maleNote")}</Alert></div>}
          {r.imputedFields.length > 0 && <div className="mt-3"><Alert kind="info">{t("result.imputed", { fields: r.imputedFields.map((k) => t(`fields.${k}.label`)).join(", ") })}</Alert></div>}
        </Card>

        <Card>
          <h2 className="font-semibold text-navy-900">{t("result.model")}</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-slate-500">{t("result.model")}</dt><dd className="font-medium">{r.modelName}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-slate-500">{t("result.version")}</dt><dd className="font-medium">{data.modelVersion}</dd></div>
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">{t("result.disclaimer")}</p>
          <Link href="/learn" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-electric hover:underline"><BookOpen className="h-4 w-4" /> {t("result.seeEducation")}</Link>
        </Card>
      </div>

      <Card>
        <h2 className="text-lg font-semibold text-navy-900">{t("result.factors")}</h2>
        <p className="mb-4 text-sm text-slate-500">{t("result.factorsSub")}</p>
        <ul className="space-y-3">
          {r.contributions.map((c) => {
            const up = c.contribution > 0.05, down = c.contribution < -0.05;
            const f = FIELDS.find((x) => x.key === c.key)!;
            const w = (Math.abs(c.contribution) / maxC) * 50;
            return (
              <li key={c.key} className="grid items-center gap-2 sm:grid-cols-[220px_1fr_150px]">
                <div className="text-sm">
                  <p className="font-medium text-slate-800">{t(`fields.${c.key}.label`)}</p>
                  <p className="text-xs text-slate-500">{t("result.yourValue")}: <b>{c.value ?? "—"} {f.unit}</b> · {t("result.typical")}: {TYPICAL[c.key]?.toFixed(c.key === "pedigree" ? 2 : 0)}</p>
                </div>
                <div className="relative h-3 rounded-full bg-slate-100" role="img" aria-label={`${t(`fields.${c.key}.label`)}: ${up ? t("result.raises") : down ? t("result.lowers") : t("result.neutral")}`}>
                  <div className="absolute inset-y-0 left-1/2 w-px bg-slate-400" />
                  <div className={`absolute inset-y-0 rounded-full ${up ? "bg-red-400" : down ? "bg-emerald-400" : "bg-slate-300"}`} style={{ width: `${w}%`, [c.contribution >= 0 ? "left" : "right"]: "50%" }} />
                </div>
                <p className={`text-sm font-semibold sm:text-right ${up ? "text-red-600" : down ? "text-emerald-600" : "text-slate-500"}`}>{up ? "▲ " + t("result.raises") : down ? "▼ " + t("result.lowers") : t("result.neutral")}</p>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-semibold text-navy-900">{t("result.params")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.filter((f) => data.inputs[f.key] !== undefined).map((f) => {
              const val = data.inputs[f.key] as number;
              const st = paramStatus(f.key, val);
              return (
                <div key={f.key} className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">{t(`fields.${f.key}.label`)}</p>
                  <p className="text-xl font-bold text-slate-900">{val} <span className="text-xs font-normal text-slate-500">{f.unit}</span></p>
                  {f.reference && <p className="mt-0.5 text-[11px] text-slate-500">{t(`refs.${f.reference.note}`)}</p>}
                  {st && <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${st === "within" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{t(`refs.${st}`)}</span>}
                </div>
              );
            })}
          </div>
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="mb-2 text-lg font-semibold text-navy-900">{t("result.explanation")}</h2>
            <p className="text-sm leading-relaxed text-slate-700">{t("result.explainText", { model: r.modelName, p: pct, low: Math.round(THRESHOLDS.low * 100), high: Math.round(THRESHOLDS.high * 100), rate, cat: t(`risk.${r.riskCategory}`) })}</p>
            <div className="mt-3"><RiskBadge category={r.riskCategory} /></div>
          </Card>
          <Card>
            <h2 className="mb-2 text-lg font-semibold text-navy-900">{t("result.prevention")}</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">{["prev1", "prev2", "prev3", "prev4"].map((k) => <li key={k}>{t(`result.${k}`)}</li>)}</ul>
          </Card>
        </div>
      </div>

      <div className="no-print"><Alert kind="warn"><span className="flex items-start gap-2"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />{t("result.disclaimer")}</span></Alert></div>

      {/* Off-screen printable report: source for both PDF export and window.print() */}
      <div id="report-wrap" aria-hidden style={{ position: "absolute", left: -10000, top: 0 }}>
        <div ref={reportRef}>
          <ReportView item={data} lang={reportLang} name={me.profile.fullName} dob={me.profile.dateOfBirth} />
        </div>
      </div>
    </div>
  );
}
