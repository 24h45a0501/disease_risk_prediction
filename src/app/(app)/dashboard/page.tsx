"use client";
import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Activity, ArrowRight, Bell, BookOpen, Bot, Boxes, CalendarClock, CheckCircle2, ClipboardList, FileText, Plus, Stethoscope, Trash2, UserRound } from "lucide-react";
import { useMe } from "@/components/AppShell";
import { useApp } from "@/components/Providers";
import { RiskTrend } from "@/components/Charts";
import { Card, RISK_STYLE, RiskBadge, Spinner, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { ageFromDob, api, fmtDate, useFetch, type AssessmentItem } from "@/lib/client";
import { paramStatus } from "@/lib/health";
import { useT } from "@/lib/useT";
import { FIELDS } from "@/ml/features";

type Notif = { id: string; kind: string; level: string; read: boolean; createdAt: string };
type Reminder = { id: string; title: string; dueOn: string; done: boolean; kind: string };
type Resource = { id: string; slug: string; category: string; titleEn: string; titleTe: string; summaryEn: string; summaryTe: string; source: string };

export default function Dashboard() {
  const t = useT();
  const { lang } = useApp();
  const { me, reload } = useMe();
  const { data: list, loading } = useFetch<{ items: AssessmentItem[] }>("/api/assessments");
  const { data: notifs } = useFetch<{ items: Notif[] }>("/api/notifications");
  const { data: rem, reload: reloadRem } = useFetch<{ items: Reminder[] }>("/api/reminders");
  const { data: res } = useFetch<{ items: Resource[]; recommended: string[] }>("/api/resources");
  const [newRem, setNewRem] = useState({ title: "", dueOn: "" });
  const [showAdd, setShowAdd] = useState(false);

  if (loading) return <Spinner className="mx-auto mt-20 h-8 w-8 text-electric" />;
  const items = list?.items ?? [];
  const latest = items[0];
  const age = ageFromDob(me.profile.dateOfBirth);
  const p = me.profile;
  const bmiProfile = p.heightCm && p.weightKg ? p.weightKg / (p.heightCm / 100) ** 2 : null;
  const recommended = (res?.items ?? []).filter((r) => res?.recommended.includes(r.id));
  const upcoming = (rem?.items ?? []).filter((r) => !r.done);
  const remTitle = (title: string) => { const k = `notif.${title}`; const out = t(k); return out === k ? title : out; };

  async function addReminder() {
    if (!newRem.title || !newRem.dueOn) return;
    await api("/api/reminders", { body: { title: newRem.title, dueOn: newRem.dueOn, kind: "custom" } });
    setNewRem({ title: "", dueOn: "" }); setShowAdd(false); reloadRem();
  }
  async function markRead(id: string) { await api("/api/notifications", { method: "PATCH", body: { id } }); reload(); }

  const quick = [
    { href: "/assessment", icon: ClipboardList, k: "nav.assessment" }, { href: "/assistant", icon: Bot, k: "nav.ai" }, { href: "/body", icon: Boxes, k: "nav.body" },
    { href: "/learn", icon: BookOpen, k: "nav.learn" }, { href: "/consultation", icon: Stethoscope, k: "nav.consultation" }, { href: "/reports", icon: FileText, k: "nav.reports" },
  ];
  const activity = items.slice(0, 5).map((i) => ({ id: i.id, text: t("dash.activityAssessment"), date: i.createdAt, href: `/reports/${i.id}` }));

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl bg-gradient-to-r from-navy-900 via-navy-800 to-electric p-6 text-white sm:p-8">
        <h1 className="text-2xl font-bold sm:text-3xl">{t("dash.welcome", { name: p.fullName.split(" ")[0] })}</h1>
        <p className="mt-1 text-sm text-blue-100">{t("dash.welcomeSub")}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/assessment" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-blue-50">{t("nav.assessment")} <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/assistant" className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10"><Bot className="h-4 w-4" /> {t("dash.askAssistant")}</Link>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Profile overview */}
        <Card>
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-navy-900"><UserRound className="h-4 w-4 text-electric" /> {t("dash.profile")}</h2>
          <div className="flex items-center gap-3">
            {p.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.avatarUrl} alt="" className="h-14 w-14 rounded-full object-cover" />
            ) : <span className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-electric to-cyan-glow text-xl font-bold text-white">{p.fullName.charAt(0).toUpperCase()}</span>}
            <div className="min-w-0"><p className="truncate font-semibold">{p.fullName}</p><p className="truncate text-xs text-slate-500">{me.user.email}</p></div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-slate-500">{t("dash.age")}</dt><dd className="font-medium">{age !== null ? t("dash.yearsOld", { n: age }) : "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">{t("auth.gender")}</dt><dd className="font-medium">{p.gender ? t(`auth.${p.gender}`) : "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">{t("settings.height")}</dt><dd className="font-medium">{p.heightCm ?? "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">{t("settings.weight")}</dt><dd className="font-medium">{p.weightKg ?? "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">{t("dash.bmiLabel")}</dt><dd className="font-medium">{bmiProfile ? bmiProfile.toFixed(1) : latest ? String(latest.inputs.bmi) : "—"}</dd></div>
            <div><dt className="text-xs text-slate-500">{t("common.language")}</dt><dd className="font-medium">{p.language === "te" ? "తెలుగు" : "English"}</dd></div>
          </dl>
          {(!p.gender || !p.heightCm || !p.weightKg) && (
            <Link href="/settings" className="mt-4 block rounded-xl bg-amber-50 p-3 text-xs text-amber-900 hover:bg-amber-100"><b>{t("dash.completeProfile")}</b> — {t("dash.profileIncomplete")}</Link>
          )}
        </Card>

        {/* Latest assessment */}
        <Card className="lg:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-navy-900"><Activity className="h-4 w-4 text-electric" /> {t("dash.latest")}</h2>
          {latest ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl p-5" style={{ background: `${RISK_STYLE[latest.result.riskCategory].bar}14` }}>
                <p className="text-xs text-slate-600">{t("risk.label")}</p>
                <p className="text-3xl font-extrabold" style={{ color: RISK_STYLE[latest.result.riskCategory].bar }}>{t(`risk.${latest.result.riskCategory}`)}</p>
                <p className="mt-1 text-sm text-slate-700">{t("risk.probability")}: <b>{Math.round(latest.result.probability * 100)}%</b></p>
                <p className="mt-1 text-xs text-slate-500">{t("dash.lastOn", { date: fmtDate(latest.createdAt, lang) })}</p>
                <Link href={`/reports/${latest.id}`} className={`${btnPrimary} mt-4 !py-2`}>{t("dash.viewResult")}</Link>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-slate-500">{t("dash.trend")}</p>
                {items.length > 1 ? <RiskTrend items={items} height={170} /> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">{t("dash.needTwo")}</p>}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-50 p-8 text-center">
              <ClipboardList className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-slate-600">{t("dash.noAssessment")}</p>
              <Link href="/assessment" className={`${btnPrimary} mt-4`}>{t("dash.takeFirst")}</Link>
            </div>
          )}
        </Card>
      </div>

      {/* Parameter cards */}
      {latest && (
        <section>
          <h2 className="mb-3 font-semibold text-navy-900">{t("dash.params")} <span className="text-xs font-normal text-slate-500">· {fmtDate(latest.createdAt, lang)}</span></h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {FIELDS.filter((f) => latest.inputs[f.key] !== undefined && f.key !== "pregnancies" && f.key !== "pedigree").map((f) => {
              const val = latest.inputs[f.key] as number;
              const st = paramStatus(f.key, val);
              return (
                <Card key={f.key} className="!p-4">
                  <p className="truncate text-xs text-slate-500">{t(`fields.${f.key}.label`)}</p>
                  <p className="mt-1 text-2xl font-bold">{val}<span className="ml-1 text-xs font-normal text-slate-500">{f.unit}</span></p>
                  {st && <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${st === "within" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{t(`refs.${st}`)}</span>}
                </Card>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* History */}
        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-navy-900">{t("dash.history")}</h2><Link href="/reports" className="text-sm font-medium text-electric hover:underline">{t("common.viewAll")}</Link></div>
          {items.length === 0 ? <p className="text-sm text-slate-500">{t("reports.none")}</p> : (
            <ul className="divide-y divide-slate-100">
              {items.slice(0, 5).map((i) => (
                <li key={i.id}><Link href={`/reports/${i.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50">
                  <span className="text-sm text-slate-700">{fmtDate(i.createdAt, lang, true)}</span>
                  <span className="flex items-center gap-3"><span className="text-sm font-semibold">{Math.round(i.result.probability * 100)}%</span><RiskBadge category={i.result.riskCategory} /></span>
                </Link></li>
              ))}
            </ul>
          )}
        </Card>

        {/* Quick access */}
        <Card>
          <h2 className="mb-3 font-semibold text-navy-900">{t("dash.quick")}</h2>
          <div className="grid grid-cols-2 gap-2">
            {quick.map((q) => (
              <Link key={q.href} href={q.href} className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 p-3 text-center text-xs font-medium text-slate-700 transition hover:border-electric hover:bg-blue-50 hover:text-electric">
                <q.icon className="h-5 w-5" />{t(q.k)}
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Notifications */}
        <Card>
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold text-navy-900"><Bell className="h-4 w-4 text-electric" /> {t("dash.notifications")}</h2><Link href="/notifications" className="text-sm font-medium text-electric hover:underline">{t("common.viewAll")}</Link></div>
          {(notifs?.items ?? []).length === 0 ? <p className="text-sm text-slate-500">{t("dash.noNotifications")}</p> : (
            <ul className="space-y-2">
              {notifs!.items.slice(0, 4).map((n) => (
                <li key={n.id} className={`rounded-xl border p-3 text-sm ${n.level === "safety" ? "border-red-200 bg-red-50" : n.read ? "border-slate-200" : "border-blue-200 bg-blue-50"}`}>
                  <p className="font-medium text-slate-900">{t(`notif.${n.kind}`)}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{t(`notif.${n.kind}D`)}</p>
                  {!n.read && <button onClick={() => markRead(n.id)} className="mt-1 text-xs font-medium text-electric hover:underline">{t("common.markAllRead").split(" ")[0]} ✓</button>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Reminders */}
        <Card>
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold text-navy-900"><CalendarClock className="h-4 w-4 text-electric" /> {t("dash.reminders")}</h2><button onClick={() => setShowAdd(!showAdd)} className="rounded-lg p-1.5 text-electric hover:bg-blue-50" aria-label={t("dash.addReminder")}><Plus className="h-4 w-4" /></button></div>
          {showAdd && (
            <div className="mb-3 space-y-2 rounded-xl bg-slate-50 p-3">
              <input value={newRem.title} onChange={(e) => setNewRem({ ...newRem, title: e.target.value })} placeholder={t("dash.reminderTitle")} aria-label={t("dash.reminderTitle")} className={inputCls} />
              <input type="date" value={newRem.dueOn} onChange={(e) => setNewRem({ ...newRem, dueOn: e.target.value })} aria-label={t("dash.dueOn")} className={inputCls} />
              <button onClick={addReminder} className={`${btnPrimary} w-full !py-2`}>{t("common.add")}</button>
            </div>
          )}
          {upcoming.length === 0 ? <p className="text-sm text-slate-500">{t("dash.noReminders")}</p> : (
            <ul className="space-y-2">
              {upcoming.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm">
                  <button onClick={async () => { await api("/api/reminders", { method: "PATCH", body: { id: r.id, done: true } }); reloadRem(); }} aria-label="done" className="text-slate-400 hover:text-emerald-600"><CheckCircle2 className="h-5 w-5" /></button>
                  <div className="min-w-0 flex-1"><p className="truncate font-medium">{remTitle(r.title)}</p><p className="text-xs text-slate-500">{t("dash.dueOn")} {fmtDate(r.dueOn, lang)}</p></div>
                  <button onClick={async () => { await api("/api/reminders", { method: "DELETE", body: { id: r.id } }); reloadRem(); }} className="text-slate-300 hover:text-red-500" aria-label={t("common.delete")}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Activity */}
        <Card>
          <h2 className="mb-3 font-semibold text-navy-900">{t("dash.activity")}</h2>
          {activity.length === 0 ? <p className="text-sm text-slate-500">{t("dash.noActivity")}</p> : (
            <ol className="relative space-y-4 border-l border-slate-200 pl-4">
              {activity.map((a) => (
                <li key={a.id} className="relative"><span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-electric" /><Link href={a.href} className="text-sm font-medium text-slate-800 hover:text-electric">{a.text}</Link><p className="text-xs text-slate-500">{fmtDate(a.date, lang, true)}</p></li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      {/* Personalised education */}
      {recommended.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold text-navy-900">{t("dash.recommended")}</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {recommended.map((r) => (
              <Link key={r.id} href={`/learn?open=${r.slug}`} className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-electric hover:shadow-md">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-electric">{t(`learn.cat_${r.category}`)}</span>
                <p className="mt-1 font-semibold text-slate-900">{lang === "te" ? r.titleTe : r.titleEn}</p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{lang === "te" ? r.summaryTe : r.summaryEn}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="hidden"><span className={btnSecondary} /></div>
    </div>
  );
}
