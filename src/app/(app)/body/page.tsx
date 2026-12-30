"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { Info, Maximize2, Minus, Plus, RefreshCw, RotateCw } from "lucide-react";
import { Alert, Card, Spinner } from "@/components/ui";
import { useApp } from "@/components/Providers";
import type { BodyCommand, RegionId } from "@/components/Body3D";
import { fmtDate, useFetch, type AssessmentItem } from "@/lib/client";
import { paramStatus } from "@/lib/health";
import { useT } from "@/lib/useT";
import { FIELDS } from "@/ml/features";

const Body3D = dynamic(() => import("@/components/Body3D"), { ssr: false, loading: () => <div className="grid h-full place-items-center"><Spinner className="h-8 w-8 text-cyan-glow" /></div> });

const REGIONS: RegionId[] = ["brain", "thyroid", "lungs", "heart", "liver", "pancreas", "kidneys", "intestines"];
const RELATED: Record<RegionId, string[]> = {
  brain: ["bloodPressure", "systolic", "glucose"], thyroid: [], lungs: ["heartRate"], heart: ["systolic", "bloodPressure", "cholesterol", "heartRate"],
  liver: ["bmi", "cholesterol", "glucose"], pancreas: ["glucose", "bmi"], kidneys: ["bloodPressure", "systolic", "glucose"], intestines: ["bmi"],
};

export default function BodyPage() {
  const t = useT();
  const { lang } = useApp();
  const { data } = useFetch<{ items: AssessmentItem[] }>("/api/assessments");
  const [selected, setSelected] = useState<RegionId | null>("heart");
  const [cmd, setCmd] = useState<BodyCommand>(null);
  const [auto, setAuto] = useState(false);
  const send = (type: NonNullable<BodyCommand>["type"]) => setCmd({ type, n: Date.now() });
  const latest = data?.items[0];

  const ctrl = "grid h-10 w-10 place-items-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur hover:bg-white/20";
  const indicators = FIELDS.filter((f) => f.reference);

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-navy-900">{t("body.title")}</h1><p className="text-sm text-slate-600">{t("body.subtitle")}</p></div>
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <div className="relative h-[460px] overflow-hidden rounded-3xl bg-gradient-to-b from-navy-900 to-navy-950 shadow-xl sm:h-[600px]">
            <Body3D selected={selected} onSelect={setSelected} command={cmd} autoRotate={auto} className="h-full w-full" />
            <div className="absolute left-3 top-3 flex flex-col gap-2">
              <button onClick={() => send("front")} className={`${ctrl} !w-auto px-3 text-xs font-semibold`}>{t("body.front")}</button>
              <button onClick={() => send("back")} className={`${ctrl} !w-auto px-3 text-xs font-semibold`}>{t("body.back")}</button>
            </div>
            <div className="absolute right-3 top-3 flex flex-col gap-2">
              <button onClick={() => send("zoomIn")} className={ctrl} aria-label={t("body.zoomIn")}><Plus className="h-4 w-4" /></button>
              <button onClick={() => send("zoomOut")} className={ctrl} aria-label={t("body.zoomOut")}><Minus className="h-4 w-4" /></button>
              <button onClick={() => send("reset")} className={ctrl} aria-label={t("body.reset")}><RefreshCw className="h-4 w-4" /></button>
              <button onClick={() => setAuto(!auto)} aria-pressed={auto} className={`${ctrl} ${auto ? "!bg-electric" : ""}`} aria-label={t("body.autoRotate")}><RotateCw className="h-4 w-4" /></button>
            </div>
            <p className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-1.5 text-xs text-slate-300"><Maximize2 className="h-3 w-3" /> {t("body.select")}</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("body.select")}>
            {REGIONS.map((r) => (
              <button key={r} onClick={() => setSelected(r)} aria-pressed={selected === r} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${selected === r ? "border-electric bg-electric text-white" : "border-slate-300 bg-white text-slate-700 hover:border-electric"}`}>{t(`body.${r}`)}</button>
            ))}
          </div>
        </div>

        <div className="space-y-6 xl:col-span-2">
          <Card>
            {selected ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-electric">{t("body.didYouKnow")}</p>
                <h2 className="mt-1 text-xl font-bold text-navy-900">{t(`body.${selected}`)}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{t(`body.${selected}D`)}</p>
                <h3 className="mb-2 mt-4 text-sm font-semibold text-slate-800">{t("body.related")}</h3>
                {RELATED[selected].length === 0 ? <p className="text-sm text-slate-500">—</p> : (
                  <ul className="space-y-2">
                    {RELATED[selected].map((k) => {
                      const f = FIELDS.find((x) => x.key === k)!;
                      const val = latest?.inputs[k] as number | undefined;
                      const st = paramStatus(k, val);
                      return (
                        <li key={k} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                          <span className="text-slate-700">{t(`fields.${k}.label`)}</span>
                          <span className="flex items-center gap-2 font-semibold">{val !== undefined ? `${val} ${f.unit}` : <span className="font-normal text-slate-400">{t("common.notEntered")}</span>}
                            {st && <span className={`h-2.5 w-2.5 rounded-full ${st === "within" ? "bg-emerald-500" : "bg-amber-500"}`} />}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : <p className="text-sm text-slate-500">{t("body.select")}</p>}
          </Card>

          <Card>
            <h2 className="font-semibold text-navy-900">{t("body.indicators")}</h2>
            <p className="mb-3 mt-1 flex items-start gap-1.5 text-xs text-slate-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t("body.indicatorsNote")}</p>
            {!latest ? <Alert kind="info">{t("body.noData")}</Alert> : (
              <>
                <p className="mb-3 text-xs text-slate-500">{t("body.from", { date: fmtDate(latest.createdAt, lang) })}</p>
                <div className="grid grid-cols-2 gap-3">
                  {indicators.map((f) => {
                    const val = latest.inputs[f.key] as number | undefined;
                    const st = paramStatus(f.key, val);
                    return (
                      <div key={f.key} className={`rounded-xl border p-3 ${st === "within" ? "border-emerald-200 bg-emerald-50/50" : st ? "border-amber-200 bg-amber-50/50" : "border-slate-200"}`}>
                        <p className="truncate text-[11px] text-slate-500">{t(`fields.${f.key}.label`)}</p>
                        <p className="text-xl font-bold">{val ?? "—"}<span className="ml-1 text-[11px] font-normal text-slate-500">{val !== undefined ? f.unit : ""}</span></p>
                        <p className="mt-0.5 text-[10px] leading-tight text-slate-500">{t(`refs.${f.reference!.note}`)}</p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
