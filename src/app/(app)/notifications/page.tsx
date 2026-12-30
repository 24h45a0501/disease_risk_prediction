"use client";
import { useState } from "react";
import { AlertTriangle, Bell, CheckCheck, Info, Lock, Trash2 } from "lucide-react";
import { useMe } from "@/components/AppShell";
import { useApp } from "@/components/Providers";
import { Alert, Card, Spinner, inputCls } from "@/components/ui";
import { api, fmtDate, useFetch } from "@/lib/client";
import { useT } from "@/lib/useT";

type Notif = { id: string; kind: string; level: string; essential: boolean; read: boolean; createdAt: string };
type Rem = { id: string; title: string; dueOn: string; done: boolean };

export default function NotificationsPage() {
  const t = useT();
  const { lang } = useApp();
  const { me, reload: reloadMe } = useMe();
  const { data, loading, reload } = useFetch<{ items: Notif[] }>("/api/notifications");
  const { data: rem, reload: reloadRem } = useFetch<{ items: Rem[] }>("/api/reminders");
  const [form, setForm] = useState({ title: "", dueOn: "" });
  const [prefs, setPrefs] = useState(me.prefs);
  const [saved, setSaved] = useState(false);

  async function patchPrefs(p: Partial<typeof prefs>) {
    const next = { ...prefs, ...p };
    setPrefs(next);
    await api("/api/me", { method: "PATCH", body: { prefs: p } });
    setSaved(true); setTimeout(() => setSaved(false), 1500);
    reloadMe();
  }
  const toggles = [["notifyAssessment", "notif.prefAssessment"], ["notifyFollowup", "notif.prefFollowup"], ["notifyEducation", "notif.prefEducation"], ["notifyProfile", "notif.prefProfile"]] as const;
  const remTitle = (x: string) => { const o = t(`notif.${x}`); return o === `notif.${x}` ? x : o; };

  if (loading) return <Spinner className="mx-auto mt-20 h-8 w-8 text-electric" />;
  const items = data?.items ?? [];
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-navy-900">{t("notif.title")}</h1>
          <button onClick={async () => { await api("/api/notifications", { method: "PATCH", body: { all: true } }); reload(); reloadMe(); }} className="inline-flex items-center gap-1.5 text-sm font-medium text-electric hover:underline"><CheckCheck className="h-4 w-4" /> {t("common.markAllRead")}</button>
        </div>
        {items.length === 0 && <Card className="py-12 text-center text-slate-500"><Bell className="mx-auto mb-2 h-10 w-10 text-slate-300" />{t("notif.empty")}</Card>}
        {items.map((n) => (
          <Card key={n.id} className={`flex gap-3 !p-4 ${n.level === "safety" ? "border-red-200 bg-red-50" : !n.read ? "border-blue-200 bg-blue-50/50" : ""}`}>
            <span className={`mt-0.5 ${n.level === "safety" ? "text-red-600" : "text-electric"}`}>{n.level === "safety" ? <AlertTriangle className="h-5 w-5" /> : <Info className="h-5 w-5" />}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-900">{t(`notif.${n.kind}`)} {n.essential && <Lock className="ml-1 inline h-3 w-3 text-slate-400" aria-label="essential" />}</p>
              <p className="mt-0.5 text-sm text-slate-600">{t(`notif.${n.kind}D`)}</p>
              <p className="mt-1 text-xs text-slate-400">{fmtDate(n.createdAt, lang, true)}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              {!n.read && <button onClick={async () => { await api("/api/notifications", { method: "PATCH", body: { id: n.id } }); reload(); reloadMe(); }} className="text-xs font-medium text-electric hover:underline">✓</button>}
              {!n.essential && <button onClick={async () => { await api("/api/notifications", { method: "DELETE", body: { id: n.id } }); reload(); reloadMe(); }} className="text-slate-300 hover:text-red-500" aria-label={t("common.delete")}><Trash2 className="h-4 w-4" /></button>}
            </div>
          </Card>
        ))}
      </div>

      <div className="space-y-6">
        <Card>
          <h2 className="mb-3 font-semibold text-navy-900">{t("notif.settings")}</h2>
          <ul className="space-y-3">
            {toggles.map(([k, label]) => (
              <li key={k}><label className="flex items-center justify-between gap-3 text-sm text-slate-700">{t(label)}<input type="checkbox" checked={prefs[k]} onChange={(e) => patchPrefs({ [k]: e.target.checked })} className="h-5 w-5 rounded" /></label></li>
            ))}
            <li><label className="text-sm text-slate-700">{t("notif.interval")}<input type="number" min={7} max={365} value={prefs.reminderIntervalDays} onChange={(e) => setPrefs({ ...prefs, reminderIntervalDays: Number(e.target.value) })} onBlur={() => patchPrefs({ reminderIntervalDays: Math.min(365, Math.max(7, prefs.reminderIntervalDays || 90)) })} className={`${inputCls} mt-1`} /></label></li>
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><Lock className="h-3 w-3" /> {t("notif.essentialNote")}</p>
          {saved && <p className="mt-2 text-xs font-medium text-emerald-600">{t("common.saved")} ✓</p>}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-navy-900">{t("notif.reminders")}</h2>
          <div className="mb-3 space-y-2">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t("notif.addTitle")} aria-label={t("notif.addTitle")} className={inputCls} />
            <input type="date" value={form.dueOn} onChange={(e) => setForm({ ...form, dueOn: e.target.value })} className={inputCls} aria-label={t("dash.dueOn")} />
            <button onClick={async () => { if (!form.title || !form.dueOn) return; await api("/api/reminders", { body: { ...form, kind: "followup" } }); setForm({ title: "", dueOn: "" }); reloadRem(); }} className="w-full rounded-xl bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600">{t("common.add")}</button>
          </div>
          <ul className="space-y-2">
            {(rem?.items ?? []).map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-sm">
                <input type="checkbox" checked={r.done} onChange={async (e) => { await api("/api/reminders", { method: "PATCH", body: { id: r.id, done: e.target.checked } }); reloadRem(); }} className="h-4 w-4" aria-label="done" />
                <div className={`min-w-0 flex-1 ${r.done ? "text-slate-400 line-through" : ""}`}><p className="truncate font-medium">{remTitle(r.title)}</p><p className="text-xs text-slate-500">{fmtDate(r.dueOn, lang)}</p></div>
                <button onClick={async () => { await api("/api/reminders", { method: "DELETE", body: { id: r.id } }); reloadRem(); }} className="text-slate-300 hover:text-red-500" aria-label={t("common.delete")}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-3"><Alert kind="info">{t("common.notDiagnosis")}</Alert></div>
        </Card>
      </div>
    </div>
  );
}
