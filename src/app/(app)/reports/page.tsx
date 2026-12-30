"use client";
import { useState } from "react";
import Link from "next/link";
import { ClipboardList, Eye, Trash2 } from "lucide-react";
import { useApp } from "@/components/Providers";
import { CompareBars, ParamTrend } from "@/components/Charts";
import { Alert, Card, RiskBadge, Spinner, btnPrimary, inputCls } from "@/components/ui";
import { api, fmtDate, useFetch, type AssessmentItem } from "@/lib/client";
import { useT } from "@/lib/useT";
import { FIELDS } from "@/ml/features";

type DiseaseTab = "all" | "diabetes" | "heart" | "kidney" | "lung";

const DISEASE_BADGE: Record<string, string> = {
  diabetes: "bg-blue-100 text-blue-800",
  heart:    "bg-rose-100 text-rose-800",
  kidney:   "bg-violet-100 text-violet-800",
  lung:     "bg-emerald-100 text-emerald-800",
};

function DiseaseBadge({ disease }: { disease: string | undefined }) {
  if (!disease) return null;
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${DISEASE_BADGE[disease] ?? "bg-slate-100 text-slate-700"}`}>
      {disease}
    </span>
  );
}

export default function ReportsPage() {
  const t = useT();
  const { lang } = useApp();
  const { data, loading, reload } = useFetch<{ items: AssessmentItem[] }>("/api/assessments");
  const [aId, setA] = useState<string>("");
  const [bId, setB] = useState<string>("");
  const [msg, setMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DiseaseTab>("all");

  if (loading) return <Spinner className="mx-auto mt-20 h-8 w-8 text-electric" />;
  const allItems = data?.items ?? [];

  const filtered = activeTab === "all" ? allItems : allItems.filter((i) => (i.disease ?? "diabetes") === activeTab);
  const asc = [...filtered].reverse();
  const a = filtered.find((i) => i.id === aId) ?? asc[0];
  const b = filtered.find((i) => i.id === bId) ?? asc[asc.length - 1];

  async function remove(id: string) {
    if (!confirm(t("common.confirmDelete"))) return;
    await api(`/api/assessments/${id}`, { method: "DELETE" });
    setMsg(t("reports.deleted")); reload();
  }

  const TABS: { key: DiseaseTab; label: string }[] = [
    { key: "all",      label: t("reports.tabAll") },
    { key: "diabetes", label: t("reports.tabDiabetes") },
    { key: "heart",    label: t("reports.tabHeart") },
    { key: "kidney",   label: t("reports.tabKidney") },
    { key: "lung",     label: t("reports.tabLung") },
  ];

  // Only show parameter trends/compare for diabetes assessments (they have the right fields)
  const diabetesItems = filtered.filter((i) => !i.disease || i.disease === "diabetes");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t("reports.title")}</h1>
          <p className="text-sm text-slate-600">{t("reports.subtitle")}</p>
        </div>
        <Link href="/assessment" className={btnPrimary}><ClipboardList className="h-4 w-4" /> {t("nav.assessment")}</Link>
      </div>
      {msg && <Alert kind="success">{msg}</Alert>}

      {/* Disease tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {TABS.map((tab) => {
          const count = tab.key === "all" ? allItems.length : allItems.filter((i) => (i.disease ?? "diabetes") === tab.key).length;
          return (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setA(""); setB(""); }}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === tab.key ? "bg-white text-electric shadow" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
              {count > 0 && (
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${activeTab === tab.key ? "bg-blue-100 text-blue-700" : "bg-slate-200 text-slate-600"}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <Card className="py-14 text-center">
          <ClipboardList className="mx-auto h-12 w-12 text-slate-300" />
          <p className="mt-3 text-slate-600">{t("reports.none")}</p>
          <Link href="/assessment" className={`${btnPrimary} mt-4`}>{t("dash.takeFirst")}</Link>
        </Card>
      ) : (
        <>
          <Card className="!p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{t("common.date")}</th>
                    <th className="px-4 py-3">{t("reports.diseaseTag")}</th>
                    <th className="px-4 py-3">{t("reports.category")}</th>
                    <th className="px-4 py-3">{t("reports.prob")}</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((i) => (
                    <tr key={i.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">{fmtDate(i.createdAt, lang, true)}</td>
                      <td className="px-4 py-3"><DiseaseBadge disease={i.disease ?? "diabetes"} /></td>
                      <td className="px-4 py-3"><RiskBadge category={i.result.riskCategory} /></td>
                      <td className="px-4 py-3 font-semibold">{Math.round(i.result.probability * 100)}%</td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/reports/${i.id}`} className="mr-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-electric hover:bg-blue-50">
                          <Eye className="h-4 w-4" /> {t("common.view")}
                        </Link>
                        <button onClick={() => remove(i.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t("common.delete")}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 font-semibold text-navy-900">{t("reports.timeline")}</h2>
              <ol className="relative space-y-5 border-l-2 border-slate-200 pl-5">
                {asc.map((i) => (
                  <li key={i.id} className="relative">
                    <span className={`absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white ${
                      i.result.riskCategory === "low" ? "bg-emerald-500" : i.result.riskCategory === "moderate" ? "bg-amber-500" : "bg-red-500"
                    }`} />
                    <Link href={`/reports/${i.id}`} className="block rounded-lg hover:bg-slate-50">
                      <p className="text-sm font-semibold text-slate-800">
                        {fmtDate(i.createdAt, lang)} — {t(`risk.${i.result.riskCategory}`)} ({Math.round(i.result.probability * 100)}%)
                        {i.disease && i.disease !== "diabetes" && (
                          <DiseaseBadge disease={i.disease} />
                        )}
                      </p>
                      <p className="text-xs text-slate-500 capitalize">{i.disease ?? "diabetes"} · {i.result.modelName}</p>
                    </Link>
                  </li>
                ))}
              </ol>
            </Card>

            {diabetesItems.length >= 2 ? (
              <Card>
                <h2 className="mb-3 font-semibold text-navy-900">{t("reports.trends")}</h2>
                <ParamTrend items={diabetesItems} keys={["glucose", "bloodPressure", "bmi"]} />
              </Card>
            ) : (
              <Card>
                <h2 className="mb-3 font-semibold text-navy-900">{t("reports.trends")}</h2>
                <p className="text-sm text-slate-500">{t("dash.needTwo")}</p>
              </Card>
            )}
          </div>

          {diabetesItems.length >= 2 && a && b && (!a.disease || a.disease === "diabetes") && (!b.disease || b.disease === "diabetes") && (
            <Card>
              <h2 className="mb-1 font-semibold text-navy-900">{t("reports.compare")}</h2>
              <p className="mb-4 text-xs text-slate-500">{t("reports.changeNote")}</p>
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-slate-600">
                  {t("reports.first")}
                  <select value={a.id} onChange={(e) => setA(e.target.value)} className={`${inputCls} mt-1`}>
                    {diabetesItems.map((i) => <option key={i.id} value={i.id}>{fmtDate(i.createdAt, lang, true)}</option>)}
                  </select>
                </label>
                <label className="text-xs text-slate-600">
                  {t("reports.latest")}
                  <select value={b.id} onChange={(e) => setB(e.target.value)} className={`${inputCls} mt-1`}>
                    {diabetesItems.map((i) => <option key={i.id} value={i.id}>{fmtDate(i.createdAt, lang, true)}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <CompareBars a={a} b={b} labelA={fmtDate(a.createdAt, lang)} labelB={fmtDate(b.createdAt, lang)} />
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500">
                      <th className="py-2">{t("analytics.series")}</th>
                      <th>{fmtDate(a.createdAt, lang)}</th>
                      <th>{fmtDate(b.createdAt, lang)}</th>
                      <th>{t("reports.delta")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {FIELDS.filter((f) => a.inputs[f.key] !== undefined && b.inputs[f.key] !== undefined).map((f) => {
                      const d = (b.inputs[f.key] as number) - (a.inputs[f.key] as number);
                      return (
                        <tr key={f.key}>
                          <td className="py-2 pr-2">{t(`fields.${f.key}.label`).split("(")[0]}</td>
                          <td>{String(a.inputs[f.key])}</td>
                          <td>{String(b.inputs[f.key])}</td>
                          <td className="font-medium">{d > 0 ? "+" : ""}{+d.toFixed(2)}</td>
                        </tr>
                      );
                    })}
                    <tr>
                      <td className="py-2 pr-2 font-medium">{t("reports.prob")}</td>
                      <td>{Math.round(a.result.probability * 100)}%</td>
                      <td>{Math.round(b.result.probability * 100)}%</td>
                      <td className="font-medium">{Math.round((b.result.probability - a.result.probability) * 100)} pp</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
