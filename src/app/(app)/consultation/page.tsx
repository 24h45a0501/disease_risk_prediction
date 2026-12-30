"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { Bot, CalendarPlus, NotebookPen, ShieldAlert, Trash2, UserRound, Mic, Circle } from "lucide-react";
import ChatPanel from "@/components/ChatPanel";
import { useMe } from "@/components/AppShell";
import { useApp } from "@/components/Providers";
import { Alert, Card, Field, RiskBadge, Spinner, btnPrimary, inputCls } from "@/components/ui";
import { ClientApiError, ageFromDob, api, errText, fieldErrors, fmtDate, useFetch, type AssessmentItem } from "@/lib/client";
import { useT } from "@/lib/useT";
import type { DoctorId } from "@/components/DoctorAvatar3D";

const Avatar = dynamic(() => import("@/components/DoctorAvatar3D"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center"><Spinner className="h-8 w-8 text-cyan-glow" /></div>,
});

type Note = { id: string; content: string; createdAt: string };
type Appt = { id: string; preferredDate: string; mode: string; reason: string; status: string; createdAt: string };

const DOCTORS: { id: DoctorId; name: string; specialty: string; online: boolean; color: string; accentCls: string; badgeCls: string }[] = [
  { id: "default", name: "Dr. Alex Morgan",    specialty: "General Physician",  online: true,  color: "blue",    accentCls: "border-blue-400 bg-blue-50",    badgeCls: "bg-blue-100 text-blue-800" },
  { id: "sarah",   name: "Dr. Sarah Chen",     specialty: "Cardiologist",       online: true,  color: "rose",    accentCls: "border-pink-400 bg-pink-50",    badgeCls: "bg-pink-100 text-pink-800" },
  { id: "raj",     name: "Dr. Raj Patel",      specialty: "Endocrinologist",    online: false, color: "amber",   accentCls: "border-amber-400 bg-amber-50",  badgeCls: "bg-amber-100 text-amber-800" },
  { id: "priya",   name: "Dr. Priya Sharma",   specialty: "Pulmonologist",      online: true,  color: "emerald", accentCls: "border-emerald-400 bg-emerald-50", badgeCls: "bg-emerald-100 text-emerald-800" },
  { id: "ahmed",   name: "Dr. Ahmed Khan",     specialty: "Nephrologist",       online: false, color: "violet",  accentCls: "border-violet-400 bg-violet-50", badgeCls: "bg-violet-100 text-violet-800" },
];

export default function ConsultationPage() {
  const t = useT();
  const { lang } = useApp();
  const { me } = useMe();
  const { data: list } = useFetch<{ items: AssessmentItem[] }>("/api/assessments");
  const { data, reload } = useFetch<{ notes: Note[]; appointments: Appt[] }>("/api/consultation");
  const [speaking, setSpeaking] = useState(false);
  const [prefill, setPrefill] = useState<{ text: string; n: number }>();
  const [note, setNote] = useState("");
  const [appt, setAppt] = useState({ preferredDate: "", mode: "video", reason: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState(DOCTORS[0]);

  const latest = list?.items[0];
  const p = me.profile;
  const age = ageFromDob(p.dateOfBirth);
  const qs = ["q1", "q2", "q3", "q4"].map((k) => t(`consult.${k}`));

  async function addNote() {
    if (!note.trim()) return;
    await api("/api/consultation", { body: { type: "note", content: note } });
    setNote(""); reload();
  }
  async function requestAppt() {
    setErrors({}); setMsg(null); setErr(null);
    try {
      await api("/api/consultation", { body: { type: "appointment", ...appt } });
      setAppt({ preferredDate: "", mode: "video", reason: "" });
      setMsg(t("consult.requested")); reload();
    } catch (e) {
      setErrors(fieldErrors(t, e));
      setErr(errText(t, e instanceof ClientApiError ? e.code : "network"));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
          <Bot className="h-6 w-6 text-electric" /> {t("consult.title")}
        </h1>
        <p className="text-sm text-slate-600">{t("consult.subtitle")}</p>
      </div>
      <Alert kind="warn">
        <span className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span><b>{t("consult.aiLabel")}.</b> {t("consult.aiNote")}</span>
        </span>
      </Alert>

      {/* Doctor Selector */}
      <Card>
        <h2 className="mb-3 text-sm font-semibold text-navy-900">{t("consult.doctorSelect")}</h2>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {DOCTORS.map((doc) => (
            <button
              key={doc.id}
              onClick={() => setSelectedDoctor(doc)}
              className={`flex min-w-[160px] flex-col items-center gap-1.5 rounded-2xl border-2 p-3 text-center transition-all ${
                selectedDoctor.id === doc.id ? `${doc.accentCls} shadow-md` : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${doc.badgeCls}`}>{doc.specialty}</span>
              <span className="text-sm font-semibold text-slate-900">{doc.name}</span>
              <span className={`flex items-center gap-1 text-[11px] font-medium ${doc.online ? "text-emerald-600" : "text-slate-400"}`}>
                <Circle className={`h-2 w-2 fill-current`} />
                {doc.online ? t("consult.online") : t("consult.offline")}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-6 xl:col-span-3">
          <div className="overflow-hidden rounded-3xl bg-gradient-to-b from-navy-800 via-navy-900 to-navy-950 shadow-xl">
            <div className="relative h-72 sm:h-80">
              <Avatar speaking={speaking} doctorId={selectedDoctor.id} className="h-full w-full" />
              <span className="absolute left-3 top-3 rounded-full bg-cyan-glow/20 px-3 py-1 text-xs font-semibold text-cyan-200 backdrop-blur">
                {selectedDoctor.name} · {selectedDoctor.specialty}
              </span>
              {speaking && (
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-xs text-white backdrop-blur">
                  {t("consult.speaking")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 border-t border-white/10 px-4 py-2 text-xs text-slate-300">
              <Mic className="h-3.5 w-3.5" /> {t("consult.voice")}: {t("chat.mic")} · {t("chat.listen")}
            </div>
            <div className="flex h-[560px] flex-col bg-white">
              <ChatPanel kind="consultation" autoSpeak onSpeaking={setSpeaking} suggestions={qs} prefill={prefill} className="h-full" />
            </div>
          </div>
        </div>

        <div className="space-y-6 xl:col-span-2">
          <Card>
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-navy-900">
              <UserRound className="h-4 w-4 text-electric" /> {t("consult.patientSummary")}
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">{t("auth.fullName")}</dt><dd className="font-medium">{p.fullName}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t("dash.age")}</dt><dd className="font-medium">{age ?? "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t("auth.gender")}</dt><dd className="font-medium">{p.gender ? t(`auth.${p.gender}`) : "—"}</dd></div>
              <div className="flex justify-between">
                <dt className="text-slate-500">{t("consult.latestRisk")}</dt>
                <dd>{latest ? <RiskBadge category={latest.result.riskCategory} /> : <span className="text-slate-400">{t("consult.noProfile")}</span>}</dd>
              </div>
              {latest && (
                <div className="flex justify-between">
                  <dt className="text-slate-500">{t("reports.prob")}</dt>
                  <dd className="font-medium">{Math.round(latest.result.probability * 100)}% · {fmtDate(latest.createdAt, lang)}</dd>
                </div>
              )}
              <div><dt className="text-slate-500">{t("consult.conditions")}</dt><dd className="mt-0.5 font-medium">{p.conditions || "—"}</dd></div>
            </dl>
          </Card>

          {/* Doctors Available panel */}
          <Card>
            <h2 className="mb-3 text-sm font-semibold text-navy-900">{t("consult.doctorAvailable")}</h2>
            <ul className="space-y-2">
              {DOCTORS.map((doc) => (
                <li key={doc.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{doc.name}</p>
                    <p className="text-xs text-slate-500">{doc.specialty}</p>
                  </div>
                  <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${doc.online ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"}`}>
                    <Circle className="h-1.5 w-1.5 fill-current" />
                    {doc.online ? t("consult.online") : t("consult.offline")}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold text-navy-900">{t("consult.questions")}</h2>
            <div className="flex flex-wrap gap-2">
              {qs.map((q) => (
                <button key={q} onClick={() => setPrefill({ text: q, n: Date.now() })} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-left text-xs text-blue-800 hover:bg-blue-100">
                  {q}
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="mb-1 flex items-center gap-2 font-semibold text-navy-900">
              <NotebookPen className="h-4 w-4 text-electric" /> {t("consult.notes")}
            </h2>
            <p className="mb-3 text-xs text-slate-500">{t("consult.notesHint")}</p>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={4000} aria-label={t("consult.notes")} className={inputCls} />
            <button onClick={addNote} disabled={!note.trim()} className={`${btnPrimary} mt-2 !py-2`}>{t("consult.addNote")}</button>
            <ul className="mt-3 space-y-2">
              {(data?.notes ?? []).length === 0 && <li className="text-sm text-slate-400">{t("consult.noNotes")}</li>}
              {data?.notes.map((n) => (
                <li key={n.id} className="flex gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-wrap break-words">{n.content}</p>
                    <p className="mt-1 text-xs text-slate-400">{fmtDate(n.createdAt, lang, true)}</p>
                  </div>
                  <button
                    onClick={async () => { await api("/api/consultation", { method: "DELETE", body: { id: n.id, type: "note" } }); reload(); }}
                    className="text-slate-300 hover:text-red-500" aria-label={t("common.delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card>
        <h2 className="mb-1 flex items-center gap-2 font-semibold text-navy-900">
          <CalendarPlus className="h-4 w-4 text-electric" /> {t("consult.appointment")}
        </h2>
        <p className="mb-4 text-sm text-slate-600">{t("consult.apptSub")}</p>
        {msg && <div className="mb-3"><Alert kind="success">{msg}</Alert></div>}
        {err && <div className="mb-3"><Alert kind="error">{err}</Alert></div>}
        <div className="grid gap-4 md:grid-cols-3">
          <Field label={t("consult.prefDate")} htmlFor="ad" required error={errors.preferredDate}>
            <input id="ad" type="date" min={new Date().toISOString().slice(0, 10)} value={appt.preferredDate} onChange={(e) => setAppt({ ...appt, preferredDate: e.target.value })} className={inputCls} />
          </Field>
          <Field label={t("consult.mode")} htmlFor="am">
            <select id="am" value={appt.mode} onChange={(e) => setAppt({ ...appt, mode: e.target.value })} className={inputCls}>
              <option value="video">{t("consult.video")}</option>
              <option value="in_person">{t("consult.inPerson")}</option>
              <option value="phone">{t("consult.phone")}</option>
            </select>
          </Field>
          <Field label={t("consult.reason")} htmlFor="ar" required error={errors.reason}>
            <input id="ar" value={appt.reason} onChange={(e) => setAppt({ ...appt, reason: e.target.value })} maxLength={1000} className={inputCls} />
          </Field>
        </div>
        <button onClick={requestAppt} className={`${btnPrimary} mt-4`}>{t("consult.requestBtn")}</button>
        {(data?.appointments ?? []).length > 0 && (
          <div className="mt-5">
            <h3 className="mb-2 text-sm font-semibold text-slate-800">{t("consult.myRequests")}</h3>
            <ul className="space-y-2">
              {data!.appointments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm">
                  <div>
                    <p className="font-medium">{fmtDate(a.preferredDate, lang)} · {t(`consult.${a.mode === "in_person" ? "inPerson" : a.mode}`)}</p>
                    <p className="text-slate-500">{a.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">{t(`consult.status_${a.status}`)}</span>
                    <button
                      onClick={async () => { await api("/api/consultation", { method: "DELETE", body: { id: a.id, type: "appointment" } }); reload(); }}
                      className="text-slate-300 hover:text-red-500" aria-label={t("common.delete")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}
