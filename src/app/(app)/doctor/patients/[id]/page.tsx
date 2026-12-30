"use client";
import { use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Alert, Card, Spinner, btnSecondary } from "@/components/ui";
import { useFetch } from "@/lib/client";
import { FIELDS } from "@/ml/features";

type Item = {
  id: string; createdAt: string; modelVersion: string;
  inputs: Record<string, number | string | undefined>;
  result: { probability: number; riskCategory: "low" | "moderate" | "high"; modelName: string; imputedFields: string[] };
};
type Detail = { patient: { id: string; email: string; fullName: string; dateOfBirth: string | null; gender: string | null; heightCm: number | null; weightKg: number | null; conditions: string | null }; items: Item[] };

const catStyle: Record<string, string> = { low: "bg-emerald-100 text-emerald-800", moderate: "bg-amber-100 text-amber-800", high: "bg-red-100 text-red-800" };

/** Patient screening history for staff review. */
export default function DoctorPatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, loading } = useFetch<Detail>(`/api/doctor/patients/${id}`);

  if (loading) return <Spinner className="mx-auto mt-20 h-8 w-8 text-electric" />;
  if (error || !data) return <Alert kind="error">Patient not found.</Alert>;
  const p = data.patient;
  const age = p.dateOfBirth ? Math.floor((Date.now() - new Date(p.dateOfBirth).getTime()) / 31557600000) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{p.fullName}</h1>
          <p className="text-sm text-slate-600">{p.email}{age !== null ? ` · ${age} years` : ""}{p.gender ? ` · ${p.gender}` : ""}</p>
        </div>
        <Link href="/doctor" className={btnSecondary}><ArrowLeft className="h-4 w-4" /> Back to console</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="!p-4"><p className="text-xs text-slate-500">Height</p><p className="font-semibold">{p.heightCm ? `${p.heightCm} cm` : "—"}</p></Card>
        <Card className="!p-4"><p className="text-xs text-slate-500">Weight</p><p className="font-semibold">{p.weightKg ? `${p.weightKg} kg` : "—"}</p></Card>
        <Card className="!p-4"><p className="text-xs text-slate-500">Reported conditions</p><p className="text-sm">{p.conditions ?? "—"}</p></Card>
      </div>

      <Card className="!p-0 overflow-hidden">
        <h2 className="px-4 pt-4 font-semibold">Assessment history ({data.items.length})</h2>
        <p className="px-4 pb-2 text-xs text-slate-500">Values below were entered by the patient. Screenings are estimates, not diagnoses.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Date</th>{FIELDS.map((f) => <th key={f.key}>{f.key} ({f.unit})</th>)}<th>Category</th><th>Probability</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((it) => (
                <tr key={it.id}>
                  <td className="px-4 py-3 whitespace-nowrap">{new Date(it.createdAt).toLocaleString()}</td>
                  {FIELDS.map((f) => {
                    const v = it.inputs[f.key];
                    return <td key={f.key}>{v === undefined || v === null ? "—" : `${v} ${f.unit}`}</td>;
                  })}
                  <td><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${catStyle[it.result.riskCategory]}`}>{it.result.riskCategory}</span></td>
                  <td className="font-semibold">{Math.round(it.result.probability * 100)}%</td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan={FIELDS.length + 3} className="px-4 py-6 text-center text-slate-500">No assessments yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Alert kind="warn">This history is a screening aid for an academic demonstration. Interpret alongside clinical examination and laboratory results.</Alert>
    </div>
  );
}
