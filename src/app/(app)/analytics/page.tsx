"use client";
import { CalendarCheck, ClipboardCheck, Layers } from "lucide-react";
import { useApp } from "@/components/Providers";
import { CategoryPie, CompareBars, MonthlyBars, ParamTrend, RiskTrend } from "@/components/Charts";
import { Alert, Card, RiskBadge, Spinner } from "@/components/ui";
import { fmtDate, useFetch, type AssessmentItem } from "@/lib/client";
import { paramStatus } from "@/lib/health";
import { useT } from "@/lib/useT";
import { FIELDS } from "@/ml/features";

export default function AnalyticsPage() {
  const t = useT();
  const { lang } = useApp();
  const { data, loading } = useFetch<{ items: AssessmentItem[] }>("/api/assessments");
  if (loading) return <Spinner className="mx-auto mt-20 h-8 w-8 text-electric" />;
  const items = data?.items ?? [];
  const asc = [...items].reverse();
  const months = new Set(items.map((i) => i.createdAt.slice(0, 7))).size;
  const latest = items[0];

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-navy-900">{t("analytics.title")}</h1><p className="text-sm text-slate-600">{t("analytics.subtitle")}</p></div>
      {items.length === 0 ? <Card className="py-14 text-center text-slate-600">{t("analytics.empty")}</Card> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-100 text-electric"><Layers /></span><div><p className="text-2xl font-bold">{items.length}</p><p className="text-xs text-slate-500">{t("analytics.total")}</p></div></Card>
            <Card className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-100 text-emerald-600"><CalendarCheck /></span><div><p className="text-2xl font-bold">{months}</p><p className="text-xs text-slate-500">{t("analytics.streak")}</p></div></Card>
            <Card className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-xl bg-amber-100 text-amber-600"><ClipboardCheck /></span><div><p className="text-lg font-bold">{fmtDate(latest.createdAt, lang)}</p><p className="flex items-center gap-2 text-xs text-slate-500">{t("analytics.lastAssessed")} <RiskBadge category={latest.result.riskCategory} /></p></div></Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card><h2 className="mb-2 font-semibold text-navy-900">{t("analytics.risk")}</h2><RiskTrend items={items} /></Card>
            <Card><h2 className="mb-2 font-semibold text-navy-900">{t("analytics.params")}</h2><ParamTrend items={items} keys={["glucose", "bloodPressure", "bmi"]} /></Card>
            <Card><h2 className="mb-2 font-semibold text-navy-900">{t("analytics.monthly")}</h2><MonthlyBars items={items} /></Card>
            <Card><h2 className="mb-2 font-semibold text-navy-900">{t("analytics.distribution")}</h2><CategoryPie items={items} /></Card>
          </div>

          {items.length >= 2 && (
            <Card><h2 className="mb-2 font-semibold text-navy-900">{t("analytics.compare")}</h2><CompareBars a={asc[0]} b={items[0]} labelA={fmtDate(asc[0].createdAt, lang)} labelB={fmtDate(items[0].createdAt, lang)} /></Card>
          )}

          <Card>
            <h2 className="mb-4 font-semibold text-navy-900">{t("analytics.progress")}</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.filter((f) => f.reference && latest.inputs[f.key] !== undefined).map((f) => {
                const val = latest.inputs[f.key] as number;
                const ref = f.reference!;
                const lo = ref.low ?? f.min, hi = ref.high ?? f.max;
                const span = Math.max(hi, val) * 1.3 - Math.min(lo, val) * 0.7;
                const pos = ((val - Math.min(lo, val) * 0.7) / span) * 100;
                const st = paramStatus(f.key, val);
                return (
                  <div key={f.key}>
                    <div className="mb-1 flex justify-between text-sm"><span className="font-medium text-slate-700">{t(`fields.${f.key}.label`).split("(")[0]}</span><span className="font-bold">{val} {f.unit}</span></div>
                    <div className="relative h-3 rounded-full bg-slate-100">
                      <div className="absolute inset-y-0 rounded-full bg-emerald-200" style={{ left: `${((lo - Math.min(lo, val) * 0.7) / span) * 100}%`, width: `${((hi - lo) / span) * 100}%` }} />
                      <div className={`absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${st === "within" ? "bg-emerald-500" : "bg-amber-500"}`} style={{ left: `${pos}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">{t(`refs.${ref.note}`)}</p>
                  </div>
                );
              })}
            </div>
          </Card>
          <Alert kind="info">{t("analytics.modelNote")}</Alert>
        </>
      )}
    </div>
  );
}
