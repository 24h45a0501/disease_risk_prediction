"use client";
import { useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { Download, Lock, Trash2, Upload } from "lucide-react";
import { useMe } from "@/components/AppShell";
import { useApp } from "@/components/Providers";
import { Alert, Card, Field, LangSwitcher, Spinner, btnDanger, btnPrimary, inputCls } from "@/components/ui";
import { ClientApiError, api, errText, fieldErrors, fmtDate } from "@/lib/client";
import { useT } from "@/lib/useT";

type Tab = "personal" | "account" | "notifications" | "accessibility" | "privacy";

export default function SettingsPage() {
  const t = useT();
  const router = useRouter();
  const { lang, a11y, setA11y } = useApp();
  const { me, reload } = useMe();
  const [tab, setTab] = useState<Tab>("personal");
  const p = me.profile;
  const [f, setF] = useState({
    fullName: p.fullName, dateOfBirth: p.dateOfBirth ?? "", gender: p.gender ?? "", phone: p.phone ?? "", heightCm: p.heightCm?.toString() ?? "", weightKg: p.weightKg?.toString() ?? "",
    conditions: p.conditions ?? "", emergencyContact: p.emergencyContact ?? "",
  });
  const [avatar, setAvatar] = useState<string | null>(p.avatarUrl);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ currentPassword: "", password: "", confirmPassword: "" });
  const [delPw, setDelPw] = useState("");
  const [prefs, setPrefs] = useState(me.prefs);
  const fileRef = useRef<HTMLInputElement>(null);

  async function saveProfile() {
    setBusy(true); setMsg(null); setErrors({});
    try {
      await api("/api/me", {
        method: "PATCH",
        body: { profile: {
          fullName: f.fullName, dateOfBirth: f.dateOfBirth || undefined, gender: f.gender || null, phone: f.phone || null, heightCm: f.heightCm ? Number(f.heightCm) : null,
          weightKg: f.weightKg ? Number(f.weightKg) : null, conditions: f.conditions || null, emergencyContact: f.emergencyContact || null, avatarUrl: avatar,
        } },
      });
      setMsg({ kind: "success", text: t("settings.profileSaved") }); reload();
    } catch (e) {
      setErrors(fieldErrors(t, e) ? Object.fromEntries(Object.entries(fieldErrors(t, e)).map(([k, v]) => [k.replace("profile.", ""), v])) : {});
      setMsg({ kind: "error", text: errText(t, e instanceof ClientApiError ? e.code : "network") });
    }
    setBusy(false);
  }
  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpe?g)$/.test(file.type) || file.size > 200 * 1024) { setMsg({ kind: "error", text: t("settings.avatarTooBig") }); return; }
    const r = new FileReader();
    r.onload = () => setAvatar(String(r.result));
    r.readAsDataURL(file);
  }
  async function changePw() {
    setBusy(true); setMsg(null); setErrors({});
    try {
      await api("/api/auth/change-password", { body: pw });
      setPw({ currentPassword: "", password: "", confirmPassword: "" });
      setMsg({ kind: "success", text: t("settings.passwordChanged") });
    } catch (e) {
      setErrors(fieldErrors(t, e));
      setMsg({ kind: "error", text: errText(t, e instanceof ClientApiError ? e.code : "network") });
    }
    setBusy(false);
  }
  async function patchPrefs(patch: Partial<typeof prefs>) {
    setPrefs((p0) => ({ ...p0, ...patch }));
    await api("/api/me", { method: "PATCH", body: { prefs: patch } });
    reload();
  }
  async function deleteAccount() {
    if (!confirm(t("common.confirmDelete"))) return;
    setBusy(true); setMsg(null); setErrors({});
    try {
      await api("/api/me", { method: "DELETE", body: { password: delPw } });
      router.push("/");
      router.refresh();
    } catch (e) {
      setErrors(fieldErrors(t, e));
      setMsg({ kind: "error", text: errText(t, e instanceof ClientApiError ? e.code : "network") });
      setBusy(false);
    }
  }

  const tabs: [Tab, string][] = [["personal", "settings.personal"], ["account", "settings.account"], ["notifications", "settings.notifications"], ["accessibility", "settings.accessibility"], ["privacy", "settings.privacy"]];
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold text-navy-900">{t("settings.title")}</h1>
      <div role="tablist" aria-label={t("settings.tabs")} className="flex gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1">
        {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setMsg(null); setErrors({}); }} className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium ${tab === k ? "bg-white text-electric shadow" : "text-slate-600"}`}>{t(label)}</button>)}
      </div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      {tab === "personal" && (
        <Card className="space-y-4">
          <div className="flex items-center gap-4">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" className="h-20 w-20 rounded-full object-cover" />
            ) : <span className="grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-electric to-cyan-glow text-3xl font-bold text-white">{f.fullName.charAt(0).toUpperCase()}</span>}
            <div>
              <p className="text-sm font-medium">{t("settings.avatar")}</p>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg" onChange={onFile} className="hidden" />
              <div className="mt-1 flex gap-2"><button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"><Upload className="h-4 w-4" /> {t("settings.avatarUpload")}</button>{avatar && <button onClick={() => setAvatar(null)} className="text-sm text-slate-500 hover:text-red-600">{t("common.delete")}</button>}</div>
              <p className="mt-1 text-xs text-slate-500">{t("settings.avatarHint")}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("auth.fullName")} htmlFor="s-name" required error={errors.fullName}><input id="s-name" value={f.fullName} onChange={set("fullName")} className={inputCls} /></Field>
            <Field label={t("auth.email")} htmlFor="s-email"><input id="s-email" value={me.user.email} disabled className={inputCls} /></Field>
            <Field label={t("auth.dob")} htmlFor="s-dob" error={errors.dateOfBirth}><input id="s-dob" type="date" value={f.dateOfBirth} onChange={set("dateOfBirth")} className={inputCls} /></Field>
            <Field label={t("auth.gender")} htmlFor="s-gender"><select id="s-gender" value={f.gender} onChange={set("gender")} className={inputCls}><option value="">{t("auth.preferNot")}</option><option value="female">{t("auth.female")}</option><option value="male">{t("auth.male")}</option><option value="other">{t("auth.other")}</option></select></Field>
            <Field label={t("settings.height")} htmlFor="s-h" error={errors.heightCm}><input id="s-h" type="number" value={f.heightCm} onChange={set("heightCm")} className={inputCls} /></Field>
            <Field label={t("settings.weight")} htmlFor="s-w" error={errors.weightKg}><input id="s-w" type="number" value={f.weightKg} onChange={set("weightKg")} className={inputCls} /></Field>
            <Field label={t("settings.phone")} htmlFor="s-ph"><input id="s-ph" value={f.phone} onChange={set("phone")} className={inputCls} /></Field>
            <Field label={t("settings.emergencyContact")} htmlFor="s-ec"><input id="s-ec" value={f.emergencyContact} onChange={set("emergencyContact")} className={inputCls} /></Field>
          </div>
          <Field label={t("settings.conditions")} htmlFor="s-c" hint={t("settings.conditionsHint")}><textarea id="s-c" rows={3} maxLength={1000} value={f.conditions} onChange={set("conditions")} className={inputCls} /></Field>
          <Field label={t("common.language")}><LangSwitcher /></Field>
          <button onClick={saveProfile} disabled={busy} className={btnPrimary}>{busy && <Spinner className="h-4 w-4" />} {t("settings.saveProfile")}</button>
        </Card>
      )}

      {tab === "account" && (
        <Card className="space-y-4">
          <p className="text-sm">{t("settings.emailStatus")}: <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${me.user.emailVerified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{me.user.emailVerified ? t("settings.verified") : t("settings.unverified")}</span></p>
          <h2 className="font-semibold text-navy-900">{t("settings.changePassword")}</h2>
          <Field label={t("settings.currentPassword")} htmlFor="cpw" error={errors.currentPassword}><input id="cpw" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} className={inputCls} /></Field>
          <Field label={t("auth.newPassword")} htmlFor="npw" error={errors.password} hint={t("auth.passwordHint")}><input id="npw" type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} className={inputCls} /></Field>
          <Field label={t("auth.confirmPassword")} htmlFor="cnpw" error={errors.confirmPassword}><input id="cnpw" type="password" autoComplete="new-password" value={pw.confirmPassword} onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })} className={inputCls} /></Field>
          <button onClick={changePw} disabled={busy} className={btnPrimary}>{t("settings.changePassword")}</button>
        </Card>
      )}

      {tab === "notifications" && (
        <Card className="space-y-3">
          {([["notifyAssessment", "notif.prefAssessment"], ["notifyFollowup", "notif.prefFollowup"], ["notifyEducation", "notif.prefEducation"], ["notifyProfile", "notif.prefProfile"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center justify-between gap-3 text-sm">{t(l)}<input type="checkbox" checked={prefs[k]} onChange={(e) => patchPrefs({ [k]: e.target.checked })} className="h-5 w-5" /></label>
          ))}
          <label className="block text-sm">{t("notif.interval")}<input type="number" min={7} max={365} value={prefs.reminderIntervalDays} onChange={(e) => setPrefs({ ...prefs, reminderIntervalDays: Number(e.target.value) })} onBlur={() => patchPrefs({ reminderIntervalDays: Math.min(365, Math.max(7, prefs.reminderIntervalDays || 90)) })} className={`${inputCls} mt-1 max-w-[160px]`} /></label>
          <p className="flex items-center gap-1.5 text-xs text-slate-500"><Lock className="h-3 w-3" /> {t("notif.essentialNote")}</p>
        </Card>
      )}

      {tab === "accessibility" && (
        <Card className="space-y-4">
          <label className="flex items-center justify-between gap-3 text-sm font-medium">{t("settings.largeText")}<input type="checkbox" checked={a11y.large} onChange={(e) => { setA11y({ ...a11y, large: e.target.checked }); patchPrefs({ largeText: e.target.checked }); }} className="h-5 w-5" /></label>
          <label className="flex items-center justify-between gap-3 text-sm font-medium">{t("settings.highContrast")}<input type="checkbox" checked={a11y.contrast} onChange={(e) => { setA11y({ ...a11y, contrast: e.target.checked }); patchPrefs({ highContrast: e.target.checked }); }} className="h-5 w-5" /></label>
          <p className="text-xs text-slate-500">{t("settings.a11yNote")}</p>
        </Card>
      )}

      {tab === "privacy" && (
        <div className="space-y-5">
          <Card className="space-y-3">
            <h2 className="font-semibold text-navy-900">{t("settings.dataUse")}</h2>
            <p className="text-sm text-slate-600">{t("settings.dataUseText")}</p>
            {p.consentAcceptedAt && <p className="text-sm"><b>{t("settings.consent")}:</b> {t("settings.consentAt", { date: fmtDate(p.consentAcceptedAt, lang) })}</p>}
            <label className="flex items-center justify-between gap-3 text-sm">{t("settings.analytics")}<input type="checkbox" checked={prefs.allowUsageAnalytics} onChange={(e) => patchPrefs({ allowUsageAnalytics: e.target.checked })} className="h-5 w-5" /></label>
            <a href="/api/me/export" className={`${btnPrimary} w-fit`} download><Download className="h-4 w-4" /> {t("settings.exportData")}</a>
          </Card>
          <Card className="space-y-3 border-red-200">
            <h2 className="flex items-center gap-2 font-semibold text-red-700"><Trash2 className="h-4 w-4" /> {t("settings.deleteAccount")}</h2>
            <p className="text-sm text-slate-600">{t("settings.deleteWarn")}</p>
            <Field label={t("auth.password")} htmlFor="dpw" error={errors.password}><input id="dpw" type="password" autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} className={inputCls} /></Field>
            <button onClick={deleteAccount} disabled={busy || !delPw} className={btnDanger}>{t("settings.deleteBtn")}</button>
          </Card>
        </div>
      )}
    </div>
  );
}
