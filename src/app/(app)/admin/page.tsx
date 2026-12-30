"use client";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Pie, PieChart, Cell } from "recharts";
import { Database, FlaskConical, ListChecks, ScrollText, ShieldCheck, Users } from "lucide-react";
import { Alert, Card, Spinner, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { ClientApiError, api, useFetch } from "@/lib/client";

type Tab = "overview" | "users" | "models" | "content" | "logs";
const TABS: [Tab, string, typeof Users][] = [["overview", "Overview", ShieldCheck], ["users", "Users", Users], ["models", "Model & datasets", FlaskConical], ["content", "Content", ListChecks], ["logs", "Activity logs", ScrollText]];
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

/* Admin tooling is intentionally English-only (staff area). */
export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <div className="space-y-5">
      <div><h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900"><ShieldCheck className="h-6 w-6 text-electric" /> Administration</h1><p className="text-sm text-slate-600">Aggregate statistics only. Individual health values are never shown here. Sensitive actions are written to the audit log.</p></div>
      <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1">
        {TABS.map(([k, l, Icon]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium ${tab === k ? "bg-white text-electric shadow" : "text-slate-600"}`}><Icon className="h-4 w-4" />{l}</button>)}
      </div>
      {tab === "overview" && <Overview />}
      {tab === "users" && <UsersTab />}
      {tab === "models" && <Models />}
      {tab === "content" && <Content />}
      {tab === "logs" && <Logs />}
    </div>
  );
}

function Overview() {
  const { data, loading } = useFetch<{
    users: { total: number; verified: number; suspended: number }; assessments: number; chatMessages: number;
    perMonth: { month: string; n: number }[]; distribution: { category: string; n: number }[]; events: { kind: string; n: number }[];
  }>("/api/admin/overview");
  if (loading || !data) return <Spinner className="mx-auto h-8 w-8 text-electric" />;
  const colors: Record<string, string> = { low: "#10b981", moderate: "#f59e0b", high: "#ef4444" };
  const stats = [["Registered users", data.users.total], ["Verified emails", data.users.verified], ["Suspended", data.users.suspended], ["Assessments", data.assessments], ["Chat messages", data.chatMessages]];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{stats.map(([l, n]) => <Card key={l as string} className="!p-4"><p className="text-2xl font-bold">{n as number}</p><p className="text-xs text-slate-500">{l}</p></Card>)}</div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card><h2 className="mb-2 font-semibold">Assessments per month</h2><ResponsiveContainer width="100%" height={220}><BarChart data={data.perMonth} margin={{ left: -20 }}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="month" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="n" fill="#2f6bff" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></Card>
        <Card><h2 className="mb-2 font-semibold">Risk-category distribution (all users, aggregate)</h2><ResponsiveContainer width="100%" height={220}><PieChart><Pie data={data.distribution} dataKey="n" nameKey="category" innerRadius={45} outerRadius={80} label>{data.distribution.map((d) => <Cell key={d.category} fill={colors[d.category]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></Card>
        <Card><h2 className="mb-2 font-semibold">Usage events (last 30 days)</h2><ResponsiveContainer width="100%" height={220}><BarChart data={data.events} layout="vertical" margin={{ left: 10 }}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="kind" tick={{ fontSize: 11 }} width={80} /><Tooltip /><Bar dataKey="n" fill="#22d3ee" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer></Card>
      </div>
    </div>
  );
}

function UsersTab() {
  const { data, loading, reload } = useFetch<{ items: { id: string; email: string; role: string; status: string; emailVerified: boolean; createdAt: string; lastLoginAt: string | null; assessments: number }[] }>("/api/admin/users");
  const [err, setErr] = useState<string | null>(null);
  async function act(id: string, patch: { status?: string; role?: string }) {
    if (!confirm("Apply this change? It will be recorded in the audit log.")) return;
    try { await api("/api/admin/users", { body: { id, ...patch } }); setErr(null); reload(); } catch (e) { setErr(e instanceof ClientApiError ? e.code : "error"); }
  }
  if (loading || !data) return <Spinner className="mx-auto h-8 w-8 text-electric" />;
  return (
    <Card className="!p-0 overflow-hidden">
      {err && <div className="p-3"><Alert kind="error">{err}</Alert></div>}
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Email</th><th>Role</th><th>Status</th><th>Verified</th><th>Assessments</th><th>Joined</th><th>Last login</th><th /></tr></thead>
        <tbody className="divide-y divide-slate-100">{data.items.map((u) => (
          <tr key={u.id}><td className="px-4 py-3 font-medium">{u.email}</td><td>{u.role}</td><td><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${u.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>{u.status}</span></td><td>{u.emailVerified ? "✓" : "—"}</td><td>{u.assessments}</td><td>{new Date(u.createdAt).toLocaleDateString()}</td><td>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : "—"}</td>
            <td className="space-x-2 px-4 py-3 text-right whitespace-nowrap">
              <button onClick={() => act(u.id, { status: u.status === "active" ? "suspended" : "active" })} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50">{u.status === "active" ? "Suspend" : "Activate"}</button>
              <button onClick={() => act(u.id, { role: u.role === "admin" ? "user" : "admin" })} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50">{u.role === "admin" ? "Make user" : "Make admin"}</button>
              <button onClick={() => act(u.id, { role: u.role === "doctor" ? "user" : "doctor" })} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50">{u.role === "doctor" ? "Make user" : "Make doctor"}</button>
            </td></tr>
        ))}</tbody></table></div>
    </Card>
  );
}

type ModelsData = {
  versions: { id: string; name: string; version: string; algorithm: string; disease: string; isActive: boolean; trainedAt: string }[];
  active: {
    version: string; chosen: string; protocol: string; dataset: Record<string, unknown> & { name: string; source: string; records: number; positives: number; population: string; limitations: string; excludedFeatures: string[]; trainSize: number; testSize: number };
    comparison: { name: string; accuracy: { mean: number; sd: number }; precision: { mean: number; sd: number }; recall: { mean: number; sd: number }; f1: { mean: number; sd: number }; rocAuc: { mean: number; sd: number }; trainAccuracy: number }[];
    test: { accuracy: number; precision: number; recall: number; f1: number; rocAuc: number; brier: number; n: number; confusion: Record<string, number> };
    roc: { fpr: number; tpr: number }[]; thresholds: { low: number; high: number }; categoryValidation: { category: string; n: number; observedPositiveRate: number }[];
  };
};

function Models() {
  const { data, loading } = useFetch<ModelsData>("/api/admin/models");
  if (loading || !data) return <Spinner className="mx-auto h-8 w-8 text-electric" />;
  const a = data.active;
  return (
    <div className="space-y-5">
      <Alert kind="info">Model metrics describe performance on a research dataset. They are not a statement about any individual user&apos;s health.</Alert>
      <Card>
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Database className="h-4 w-4 text-electric" /> Dataset</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Name</dt><dd className="font-medium">{a.dataset.name}</dd></div>
          <div><dt className="text-slate-500">Source</dt><dd className="font-medium">{a.dataset.source}</dd></div>
          <div><dt className="text-slate-500">Records / positives</dt><dd className="font-medium">{a.dataset.records} / {a.dataset.positives} ({Math.round((a.dataset.positives / a.dataset.records) * 100)}%)</dd></div>
          <div><dt className="text-slate-500">Population</dt><dd className="font-medium">{a.dataset.population}</dd></div>
          <div><dt className="text-slate-500">Train / hold-out test</dt><dd className="font-medium">{a.dataset.trainSize} / {a.dataset.testSize}</dd></div>
          <div><dt className="text-slate-500">Excluded features</dt><dd className="font-medium">{a.dataset.excludedFeatures.join("; ")}</dd></div>
          <div className="sm:col-span-2"><dt className="text-slate-500">Limitations</dt><dd>{a.dataset.limitations}</dd></div>
          <div className="sm:col-span-2"><dt className="text-slate-500">Evaluation protocol</dt><dd>{a.protocol}</dd></div>
        </dl>
      </Card>
      <Card>
        <h2 className="mb-1 font-semibold">Algorithm comparison — 5-fold cross-validation (validation folds)</h2>
        <p className="mb-3 text-xs text-slate-500">Selection uses mean validation ROC-AUC, not training accuracy. Selected: <b>{a.chosen}</b></p>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Model</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1</th><th>ROC-AUC</th><th>Train acc.</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{a.comparison.map((m) => (
            <tr key={m.name} className={m.name === a.chosen ? "bg-blue-50 font-semibold" : ""}><td className="px-3 py-2">{m.name}{m.name === a.chosen && " ★"}</td>{(["accuracy", "precision", "recall", "f1", "rocAuc"] as const).map((k) => <td key={k}>{m[k].mean.toFixed(3)} <span className="text-xs font-normal text-slate-400">±{m[k].sd.toFixed(3)}</span></td>)}<td className="text-slate-500">{m.trainAccuracy.toFixed(3)}</td></tr>
          ))}</tbody></table></div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Hold-out test performance (n={a.test.n})</h2>
          <div className="grid grid-cols-3 gap-3 text-center">{([["Accuracy", pct(a.test.accuracy)], ["Precision", pct(a.test.precision)], ["Recall", pct(a.test.recall)], ["F1", a.test.f1.toFixed(3)], ["ROC-AUC", a.test.rocAuc.toFixed(3)], ["Brier", a.test.brier.toFixed(3)]] as const).map(([l, v]) => <div key={l} className="rounded-xl bg-slate-50 p-3"><p className="text-lg font-bold">{v}</p><p className="text-xs text-slate-500">{l}</p></div>)}</div>
          <p className="mt-3 text-xs text-slate-500">Confusion matrix — TP {a.test.confusion.tp}, FP {a.test.confusion.fp}, TN {a.test.confusion.tn}, FN {a.test.confusion.fn}</p>
          <h3 className="mb-1 mt-4 text-sm font-semibold">Risk-category validation (out-of-fold)</h3>
          <p className="mb-2 text-xs text-slate-500">Thresholds: Low &lt; {Math.round(a.thresholds.low * 100)}% ≤ Moderate &lt; {Math.round(a.thresholds.high * 100)}% ≤ High</p>
          <table className="w-full text-sm"><thead className="text-left text-xs text-slate-500"><tr><th>Category</th><th>n</th><th>Observed positive rate</th></tr></thead><tbody>{a.categoryValidation.map((c) => <tr key={c.category}><td className="capitalize">{c.category}</td><td>{c.n}</td><td>{pct(c.observedPositiveRate)}</td></tr>)}</tbody></table>
        </Card>
        <Card><h2 className="mb-2 font-semibold">ROC curve (hold-out)</h2><ResponsiveContainer width="100%" height={280}><LineChart data={a.roc} margin={{ left: -10 }}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 11 }} label={{ value: "False positive rate", position: "insideBottom", offset: -2, fontSize: 11 }} /><YAxis type="number" domain={[0, 1]} tick={{ fontSize: 11 }} /><Tooltip /><Line dataKey="tpr" stroke="#2f6bff" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></Card>
      </div>
      <Card>
        <h2 className="mb-3 font-semibold">Model versions</h2>
        <table className="w-full text-sm"><thead className="text-left text-xs text-slate-500"><tr><th>Name</th><th>Version</th><th>Algorithm</th><th>Disease</th><th>Trained</th><th>Active</th></tr></thead><tbody>{data.versions.map((v) => <tr key={v.id}><td>{v.name}</td><td>{v.version}</td><td>{v.algorithm}</td><td>{v.disease}</td><td>{new Date(v.trainedAt).toLocaleDateString()}</td><td>{v.isActive ? "✓" : "—"}</td></tr>)}</tbody></table>
      </Card>
    </div>
  );
}

type R = { id?: string; slug: string; category: string; titleEn: string; titleTe: string; summaryEn: string; summaryTe: string; bodyEn: string; bodyTe: string; tags: string[]; source: string; sourceUrl: string; reviewedOn: string; published: boolean };
const EMPTY: R = { slug: "", category: "disease", titleEn: "", titleTe: "", summaryEn: "", summaryTe: "", bodyEn: "", bodyTe: "", tags: [], source: "", sourceUrl: "https://", reviewedOn: new Date().toISOString().slice(0, 10), published: true };

function Content() {
  const { data, loading, reload } = useFetch<{ items: R[] }>("/api/admin/resources");
  const [edit, setEdit] = useState<R | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    try { await api("/api/admin/resources", { body: edit }); setEdit(null); setErr(null); reload(); } catch (e) { setErr(e instanceof ClientApiError ? `${e.code}: ${JSON.stringify(e.fields ?? {})}` : "error"); }
  }
  if (loading || !data) return <Spinner className="mx-auto h-8 w-8 text-electric" />;
  const F = ({ k, label, area }: { k: keyof R; label: string; area?: boolean }) => (
    <label className="block text-xs font-medium text-slate-600">{label}{area ? <textarea rows={4} value={String(edit![k] ?? "")} onChange={(e) => setEdit({ ...edit!, [k]: e.target.value })} className={`${inputCls} mt-1`} /> : <input value={k === "tags" ? (edit!.tags ?? []).join(",") : String(edit![k] ?? "")} onChange={(e) => setEdit({ ...edit!, [k]: k === "tags" ? e.target.value.split(",").map((s) => s.trim()).filter(Boolean) : e.target.value })} className={`${inputCls} mt-1`} />}</label>
  );
  return (
    <div className="space-y-4">
      <button onClick={() => setEdit({ ...EMPTY })} className={btnPrimary}>New article</button>
      {edit && (
        <Card className="space-y-3">
          {err && <Alert kind="error">{err}</Alert>}
          <div className="grid gap-3 sm:grid-cols-3"><F k="slug" label="Slug" /><label className="block text-xs font-medium text-slate-600">Category<select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} className={`${inputCls} mt-1`}>{["disease", "symptoms", "prevention", "nutrition", "exercise", "mental", "lifestyle", "faq"].map((c) => <option key={c}>{c}</option>)}</select></label><F k="tags" label="Tags (comma separated)" /></div>
          <div className="grid gap-3 sm:grid-cols-2"><F k="titleEn" label="Title (English)" /><F k="titleTe" label="Title (తెలుగు)" /><F k="summaryEn" label="Summary (English)" /><F k="summaryTe" label="Summary (తెలుగు)" /><F k="bodyEn" label="Body (English, '- ' bullets)" area /><F k="bodyTe" label="Body (తెలుగు)" area /></div>
          <div className="grid gap-3 sm:grid-cols-3"><F k="source" label="Source" /><F k="sourceUrl" label="Source URL" /><F k="reviewedOn" label="Reviewed on (YYYY-MM-DD)" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.published} onChange={(e) => setEdit({ ...edit, published: e.target.checked })} /> Published</label>
          <div className="flex gap-2"><button onClick={save} className={btnPrimary}>Save</button><button onClick={() => setEdit(null)} className={btnSecondary}>Cancel</button></div>
        </Card>
      )}
      <Card className="!p-0 overflow-hidden"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Title</th><th>Category</th><th>Source</th><th>Reviewed</th><th>Live</th><th /></tr></thead><tbody className="divide-y divide-slate-100">{data.items.map((r) => (
        <tr key={r.id}><td className="px-4 py-3 font-medium">{r.titleEn}</td><td>{r.category}</td><td className="max-w-[180px] truncate">{r.source}</td><td>{r.reviewedOn}</td><td>{r.published ? "✓" : "—"}</td><td className="space-x-2 px-4 text-right whitespace-nowrap"><button onClick={() => setEdit(r)} className="text-xs font-semibold text-electric">Edit</button><button onClick={async () => { if (confirm("Delete article?")) { await api("/api/admin/resources", { body: { delete: true, id: r.id } }); reload(); } }} className="text-xs font-semibold text-red-600">Delete</button></td></tr>
      ))}</tbody></table></Card>
    </div>
  );
}

function Logs() {
  const { data, loading } = useFetch<{ items: { id: string; actorEmail: string | null; action: string; targetType: string | null; targetId: string | null; meta: unknown; createdAt: string }[] }>("/api/admin/logs");
  if (loading || !data) return <Spinner className="mx-auto h-8 w-8 text-electric" />;
  return (
    <Card className="!p-0 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Time</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody className="divide-y divide-slate-100">{data.items.map((l) => (
      <tr key={l.id}><td className="px-4 py-2.5 whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td><td>{l.actorEmail ?? "system"}</td><td className="font-mono text-xs">{l.action}</td><td className="text-xs text-slate-500">{l.targetType} {l.targetId?.slice(0, 8)}</td><td className="max-w-[240px] truncate font-mono text-xs text-slate-500">{l.meta ? JSON.stringify(l.meta) : ""}</td></tr>
    ))}</tbody></table></div></Card>
  );
}
