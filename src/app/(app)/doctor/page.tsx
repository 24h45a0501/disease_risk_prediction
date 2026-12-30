"use client";
import Link from "next/link";
import { CalendarCheck, ClipboardList, Stethoscope, Users } from "lucide-react";
import { Alert, Card, Spinner, btnSecondary } from "@/components/ui";
import { ClientApiError, api, useFetch } from "@/lib/client";

type Patient = {
  id: string; email: string; status: string; fullName: string | null; dateOfBirth: string | null; gender: string | null;
  assessments: number; lastAssessmentAt: string | null; latestProbability: number | null; latestCategory: string | null;
};
type Request = {
  id: string; email: string; fullName: string | null; preferredDate: string; mode: string; reason: string; status: string; createdAt: string;
};
type Overview = {
  staff: { email: string; role: string };
  patients: Patient[];
  requests: Request[];
  totals: { patients: number; assessments: number; distribution: { category: string; n: number }[] };
};

const catStyle: Record<string, string> = {
  low: "bg-emerald-100 text-emerald-800",
  moderate: "bg-amber-100 text-amber-800",
  high: "bg-red-100 text-red-800",
};
const statusStyle: Record<string, string> = {
  requested: "bg-amber-100 text-amber-800",
  scheduled: "bg-blue-100 text-blue-800",
  completed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-slate-200 text-slate-700",
};

/** Doctor console — staff area, intentionally English-only like the admin console. */
export default function DoctorPage() {
  const { data, error, loading, reload } = useFetch<Overview>("/api/doctor/overview");

  async function setStatus(id: string, status: string) {
    try {
      await api("/api/doctor/appointments", { body: { id, status } });
      reload();
    } catch (e) {
      alert(e instanceof ClientApiError ? `Error: ${e.code}` : "Error");
    }
  }

  if (loading || !data) return <Spinner className="mx-auto mt-20 h-8 w-8 text-electric" />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900"><Stethoscope className="h-6 w-6 text-electric" /> Doctor console</h1>
        <p className="text-sm text-slate-600">Signed in as {data.staff.email} ({data.staff.role}). Screening records are shown for review only; they are not diagnoses. This academic tool does not replace clinical judgement.</p>
      </div>
      {error && <Alert kind="error">Could not load the console ({error.code}).</Alert>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="!p-4"><p className="text-2xl font-bold">{data.totals.patients}</p><p className="flex items-center gap-1 text-xs text-slate-500"><Users className="h-3.5 w-3.5" /> Registered patients</p></Card>
        <Card className="!p-4"><p className="text-2xl font-bold">{data.totals.assessments}</p><p className="flex items-center gap-1 text-xs text-slate-500"><ClipboardList className="h-3.5 w-3.5" /> Total assessments</p></Card>
        <Card className="!p-4"><p className="text-2xl font-bold">{data.patients.filter((p) => p.latestCategory === "high").length}</p><p className="text-xs text-slate-500">Patients whose latest category is High</p></Card>
        <Card className="!p-4"><p className="text-2xl font-bold">{data.requests.filter((r) => r.status === "requested").length}</p><p className="flex items-center gap-1 text-xs text-slate-500"><CalendarCheck className="h-3.5 w-3.5" /> Open appointment requests</p></Card>
      </div>

      <Card className="!p-0 overflow-hidden">
        <h2 className="px-4 pt-4 font-semibold">Patients</h2>
        <p className="px-4 pb-2 text-xs text-slate-500">Click a patient to review their screening history and entered values.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Patient</th><th>Email</th><th>Age / gender</th><th>Assessments</th><th>Latest category</th><th>Latest probability</th><th>Last assessment</th><th /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.patients.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium">{p.fullName ?? "—"}</td>
                  <td>{p.email}</td>
                  <td>{p.dateOfBirth ? `${Math.floor((Date.now() - new Date(p.dateOfBirth).getTime()) / 31557600000)} · ${p.gender ?? "—"}` : "—"}</td>
                  <td>{p.assessments}</td>
                  <td>{p.latestCategory ? <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${catStyle[p.latestCategory] ?? "bg-slate-200"}`}>{p.latestCategory}</span> : "—"}</td>
                  <td>{p.latestProbability !== null ? `${Math.round(p.latestProbability * 100)}%` : "—"}</td>
                  <td>{p.lastAssessmentAt ? new Date(p.lastAssessmentAt).toLocaleDateString() : "—"}</td>
                  <td className="px-4 py-3 text-right"><Link href={`/doctor/patients/${p.id}`} className={btnSecondary + " !px-3 !py-1 !text-xs"}>View history</Link></td>
                </tr>
              ))}
              {data.patients.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-500">No patient accounts yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="!p-0 overflow-hidden">
        <h2 className="px-4 pt-4 font-semibold">Appointment requests</h2>
        <p className="px-4 pb-2 text-xs text-slate-500">Requests submitted from the consultation room. Updating the status is recorded in the audit log; no scheduling provider is connected.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Patient</th><th>Preferred date</th><th>Mode</th><th>Reason</th><th>Status</th><th /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.requests.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium">{r.fullName ?? r.email}<span className="block text-xs font-normal text-slate-500">{r.email}</span></td>
                  <td>{r.preferredDate}</td>
                  <td className="capitalize">{r.mode.replace("_", " ")}</td>
                  <td className="max-w-[260px] truncate">{r.reason}</td>
                  <td><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyle[r.status] ?? "bg-slate-200"}`}>{r.status}</span></td>
                  <td className="space-x-2 px-4 py-3 text-right whitespace-nowrap">
                    {["scheduled", "completed", "cancelled"].filter((s) => s !== r.status).map((s) => (
                      <button key={s} onClick={() => setStatus(r.id, s)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium capitalize hover:bg-slate-50">{s}</button>
                    ))}
                  </td>
                </tr>
              ))}
              {data.requests.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No appointment requests yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Alert kind="warn">Probabilities are screening estimates from a research dataset model. Confirm any clinical decision with laboratory testing and your own clinical evaluation.</Alert>
    </div>
  );
}
