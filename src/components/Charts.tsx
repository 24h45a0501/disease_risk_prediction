"use client";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ReferenceArea, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { useApp } from "@/components/Providers";
import { THRESHOLDS } from "@/lib/health";
import { fmtDate, type AssessmentItem } from "@/lib/client";
import { FIELDS } from "@/ml/features";
import { useT } from "@/lib/useT";

const sortAsc = (items: AssessmentItem[]) => [...items].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
export const PARAM_COLORS: Record<string, string> = {
  glucose: "#2f6bff", bloodPressure: "#ef4444", bmi: "#10b981", systolic: "#f97316", cholesterol: "#8b5cf6", heartRate: "#ec4899", age: "#64748b", pregnancies: "#06b6d4", pedigree: "#a3a3a3",
};

export function RiskTrend({ items, height = 260 }: { items: AssessmentItem[]; height?: number }) {
  const { lang } = useApp();
  const t = useT();
  const data = sortAsc(items).map((i) => ({ date: fmtDate(i.createdAt, lang), p: +(i.result.probability * 100).toFixed(1) }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2f6bff" stopOpacity={0.4} /><stop offset="100%" stopColor="#2f6bff" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
        <ReferenceArea y1={0} y2={THRESHOLDS.low * 100} fill="#10b981" fillOpacity={0.07} />
        <ReferenceArea y1={THRESHOLDS.high * 100} y2={100} fill="#ef4444" fillOpacity={0.07} />
        <ReferenceLine y={THRESHOLDS.low * 100} stroke="#10b981" strokeDasharray="4 4" />
        <ReferenceLine y={THRESHOLDS.high * 100} stroke="#ef4444" strokeDasharray="4 4" />
        <Tooltip formatter={(v) => [`${v}%`, t("risk.probability")]} />
        <Area type="monotone" dataKey="p" stroke="#2f6bff" strokeWidth={2.5} fill="url(#rg)" dot={{ r: 4 }} activeDot={{ r: 6 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ParamTrend({ items, keys, height = 240 }: { items: AssessmentItem[]; keys: string[]; height?: number }) {
  const { lang } = useApp();
  const t = useT();
  const data = sortAsc(items).map((i) => ({ date: fmtDate(i.createdAt, lang), ...Object.fromEntries(keys.map((k) => [k, i.inputs[k] ?? null])) }));
  const f = FIELDS.find((x) => x.key === keys[0]);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
        {keys.length === 1 && f?.reference?.high !== undefined && <ReferenceLine y={f.reference.high} stroke="#f59e0b" strokeDasharray="4 4" />}
        <Tooltip />
        {keys.length > 1 && <Legend />}
        {keys.map((k) => <Line key={k} type="monotone" dataKey={k} name={t(`fields.${k}.label`)} stroke={PARAM_COLORS[k]} strokeWidth={2.5} dot={{ r: 4 }} connectNulls />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function MonthlyBars({ items, height = 240 }: { items: AssessmentItem[]; height?: number }) {
  const { lang } = useApp();
  const t = useT();
  const map = new Map<string, number>();
  for (const i of items) {
    const d = new Date(i.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  const data = [...map.entries()].sort().map(([k, n]) => ({ month: new Date(`${k}-01`).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { month: "short", year: "2-digit" }), n }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="month" tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
        <Tooltip formatter={(v) => [v, t("analytics.count")]} />
        <Bar dataKey="n" fill="#2f6bff" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CategoryPie({ items, height = 240 }: { items: AssessmentItem[]; height?: number }) {
  const t = useT();
  const colors = { low: "#10b981", moderate: "#f59e0b", high: "#ef4444" } as const;
  const data = (["low", "moderate", "high"] as const).map((c) => ({ name: t(`risk.${c}`), value: items.filter((i) => i.result.riskCategory === c).length, c })).filter((d) => d.value > 0);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3} label>
          {data.map((d) => <Cell key={d.c} fill={colors[d.c]} />)}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function CompareBars({ a, b, labelA, labelB, keys = ["glucose", "bloodPressure", "bmi"], height = 240 }: { a: AssessmentItem; b: AssessmentItem; labelA: string; labelB: string; keys?: string[]; height?: number }) {
  const t = useT();
  const data = keys.map((k) => ({ name: t(`fields.${k}.label`).split("(")[0].trim(), [labelA]: a.inputs[k] ?? 0, [labelB]: b.inputs[k] ?? 0 }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
        <YAxis tick={{ fontSize: 11 }} />
        <Tooltip />
        <Legend />
        <Bar dataKey={labelA} fill="#94a3b8" radius={[4, 4, 0, 0]} />
        <Bar dataKey={labelB} fill="#2f6bff" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
