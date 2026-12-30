"use client";
import { Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Sparkles } from "lucide-react";
import { PublicNav } from "@/components/PublicChrome";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";

const HeartbeatBackground = dynamic(() => import("@/components/HeartbeatBackground"), { ssr: false });
import { useApp } from "@/components/Providers";
import { Alert, Field, Spinner, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { ClientApiError, api, errText, fieldErrors } from "@/lib/client";
import { useT } from "@/lib/useT";

export function AuthShell({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  const t = useT();
  return (
    <div className="relative min-h-screen bg-navy-950">
      <HeartbeatBackground />
      <div className="relative z-10">
        <PublicNav authed={false} />
        <main id="main" className="mx-auto flex max-w-md flex-col px-4 py-10 sm:py-14">
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="rounded-3xl border border-white/10 bg-white/95 p-6 shadow-2xl shadow-blue-950/50 backdrop-blur sm:p-8"
          >
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">{title}</h1>
            {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
            <div className="mt-6">{children}</div>
          </motion.div>
          <p className="mt-5 text-center text-xs text-slate-400">{t("common.notDiagnosis")}</p>
        </main>
      </div>
    </div>
  );
}


function PasswordInput({ id, value, onChange, autoComplete, invalid }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; invalid?: boolean }) {
  const [show, setShow] = useState(false);
  const t = useT();
  return (
    <div className="relative">
      <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} aria-invalid={invalid} className={`${inputCls} pr-11`} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? t("auth.hide") : t("auth.show")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function LoginForm() {
  const t = useT();
  const router = useRouter();
  const { setLang } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [unverified, setUnverified] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  const [success, setSuccess] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null); setFields({}); setUnverified(false); setInfo(null); setSuccess(false);
    try {
      const r = await api<{ language: "en" | "te"; role: string }>("/api/auth/login", { body: { email, password, remember } });
      setLang(r.language, false);
      setSuccess(true);
      // Verify the session really exists, then do a hard navigation so the browser
      // definitely sends the fresh session cookie (client-side push can silently fail).
      await api("/api/me");
      window.location.href = r.role === "admin" ? "/admin" : r.role === "doctor" ? "/doctor" : "/dashboard";
    } catch (err) {
      const code = err instanceof ClientApiError ? err.code : "network";
      setFields(fieldErrors(t, err));
      setError(errText(t, code));
      setUnverified(code === "email_not_verified");
      setBusy(false);
    }
  }
  function useDemo(kind: "user" | "doctor" | "admin") {
    const creds = {
      user: ["demo@healthai.local", "Demo1234"],
      doctor: ["doctor@healthai.local", "Doctor1234"],
      admin: ["admin@healthai.local", "Admin1234"],
    }[kind];
    setEmail(creds[0]);
    setPassword(creds[1]);
    setError(null);
  }
  async function resend() {
    try {
      const r = await api<{ devLink?: string }>("/api/auth/resend", { body: { email } });
      setInfo(t("auth.resent") + (r.devLink ? ` ${t("auth.devLinkLabel")}: ${r.devLink}` : ""));
    } catch (err) {
      setError(errText(t, err instanceof ClientApiError ? err.code : "network"));
    }
  }
  return (
    <AuthShell title={t("auth.loginTitle")} sub={t("auth.loginSub")}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert kind="error">{error}</Alert>}
        {info && <Alert kind="success"><span className="break-all">{info}</span></Alert>}
        <Field label={t("auth.email")} htmlFor="email" error={fields.email}>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} required />
        </Field>
        <Field label={t("auth.password")} htmlFor="password" error={fields.password}>
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-700"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded" /> {t("auth.remember")}</label>
          <Link href="/forgot-password" className="font-medium text-electric hover:underline">{t("auth.forgot")}</Link>
        </div>
        <button className={`${btnPrimary} w-full !py-3 text-base ${success ? "!bg-emerald-600" : ""}`} disabled={busy || success} aria-live="polite">
          {success ? <><CheckCircle2 className="h-5 w-5" /> {t("auth.signingIn")}</> : busy ? <><Spinner className="h-5 w-5" /> {t("auth.signingIn")}</> : t("auth.loginBtn")}
        </button>
        {unverified && <button type="button" onClick={resend} className={`${btnSecondary} w-full`}>{t("auth.resend")}</button>}
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-center">
          <p className="text-xs text-slate-500">{t("auth.demoHint")}</p>
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3">
            <button type="button" onClick={() => useDemo("user")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline"><Sparkles className="h-4 w-4" /> {t("auth.demoUser")}</button>
            <button type="button" onClick={() => useDemo("doctor")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline"><Sparkles className="h-4 w-4" /> {t("auth.demoDoctor")}</button>
            <button type="button" onClick={() => useDemo("admin")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline"><Sparkles className="h-4 w-4" /> {t("auth.demoAdmin")}</button>
          </div>
        </div>
        <p className="text-center text-sm text-slate-600">{t("auth.noAccount")} <Link href="/register" className="font-semibold text-electric hover:underline">{t("nav.register")}</Link></p>
      </form>
    </AuthShell>
  );
}

export function RegisterForm() {
  const t = useT();
  const router = useRouter();
  const { lang, setLang } = useApp();
  const [f, setF] = useState({ fullName: "", email: "", password: "", confirmPassword: "", dateOfBirth: "", gender: "", consent: false });
  const [language, setLanguage] = useState<"en" | "te">(lang);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ emailSent: boolean; devLink?: string } | null>(null);
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setFields({});
    const local: Record<string, string> = {};
    if (f.password !== f.confirmPassword) local.confirmPassword = errText(t, "password_mismatch");
    if (!f.consent) local.consent = errText(t, "consent_required");
    if (Object.keys(local).length) { setFields(local); setBusy(false); return; }
    try {
      const r = await api<{ verificationRequired: boolean; emailSent: boolean; devLink?: string }>("/api/auth/register", {
        body: { ...f, gender: f.gender || undefined, language, consent: f.consent as true },
      });
      setLang(language, false);
      if (!r.verificationRequired) { router.push("/dashboard"); router.refresh(); return; }
      setDone({ emailSent: r.emailSent, devLink: r.devLink });
    } catch (err) {
      setFields(fieldErrors(t, err));
      setError(errText(t, err instanceof ClientApiError ? err.code : "network"));
    }
    setBusy(false);
  }

  if (done) {
    return (
      <AuthShell title={t("auth.checkEmail")}>
        <p className="text-sm text-slate-700">{t("auth.checkEmailText", { email: f.email })}</p>
        {done.devLink && <div className="mt-4"><Alert kind="warn">{t("auth.emailNotConfigured")} <a href={done.devLink} className="break-all font-medium underline">{done.devLink}</a></Alert></div>}
        <Link href="/login" className={`${btnPrimary} mt-6 w-full`}>{t("auth.backToLogin")}</Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={t("auth.registerTitle")} sub={t("auth.registerSub")}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert kind="error">{error}</Alert>}
        <Field label={t("auth.fullName")} htmlFor="fullName" required error={fields.fullName}>
          <input id="fullName" autoComplete="name" value={f.fullName} onChange={(e) => set("fullName")(e.target.value)} className={inputCls} />
        </Field>
        <Field label={t("auth.email")} htmlFor="email" required error={fields.email}>
          <input id="email" type="email" autoComplete="email" value={f.email} onChange={(e) => set("email")(e.target.value)} className={inputCls} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("auth.password")} htmlFor="password" required error={fields.password} hint={t("auth.passwordHint")}>
            <PasswordInput id="password" value={f.password} onChange={set("password")} autoComplete="new-password" invalid={Boolean(fields.password)} />
          </Field>
          <Field label={t("auth.confirmPassword")} htmlFor="confirmPassword" required error={fields.confirmPassword}>
            <PasswordInput id="confirmPassword" value={f.confirmPassword} onChange={set("confirmPassword")} autoComplete="new-password" invalid={Boolean(fields.confirmPassword)} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("auth.dob")} htmlFor="dob" required error={fields.dateOfBirth}>
            <input id="dob" type="date" max={new Date().toISOString().slice(0, 10)} value={f.dateOfBirth} onChange={(e) => set("dateOfBirth")(e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("auth.gender")} htmlFor="gender" optional>
            <select id="gender" value={f.gender} onChange={(e) => set("gender")(e.target.value)} className={inputCls}>
              <option value="">{t("auth.preferNot")}</option>
              <option value="female">{t("auth.female")}</option>
              <option value="male">{t("auth.male")}</option>
              <option value="other">{t("auth.other")}</option>
            </select>
          </Field>
        </div>
        <Field label={t("auth.prefLang")} htmlFor="language">
          <select id="language" value={language} onChange={(e) => { const l = e.target.value as "en" | "te"; setLanguage(l); setLang(l, false); }} className={inputCls}>
            <option value="en">English</option>
            <option value="te">తెలుగు</option>
          </select>
        </Field>
        <div>
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={f.consent} onChange={(e) => set("consent")(e.target.checked)} className="mt-0.5 h-4 w-4 rounded" />
            <span>{t("auth.consent")} (<Link href="/terms" className="text-electric underline" target="_blank">{t("nav.terms")}</Link>, <Link href="/privacy" className="text-electric underline" target="_blank">{t("nav.privacy")}</Link>)</span>
          </label>
          {fields.consent && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{fields.consent}</p>}
        </div>
        <button className={`${btnPrimary} w-full`} disabled={busy}>{busy && <Spinner className="h-4 w-4" />} {t("auth.registerBtn")}</button>
        <p className="text-center text-sm text-slate-600">{t("auth.haveAccount")} <Link href="/login" className="font-semibold text-electric hover:underline">{t("nav.login")}</Link></p>
      </form>
    </AuthShell>
  );
}

export function ForgotForm() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ devLink?: string } | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      setSent(await api<{ devLink?: string }>("/api/auth/forgot", { body: { email } }));
    } catch (err) {
      setError(errText(t, err instanceof ClientApiError ? err.code : "network"));
    }
    setBusy(false);
  }
  return (
    <AuthShell title={t("auth.forgotTitle")} sub={t("auth.forgotSub")}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert kind="error">{error}</Alert>}
        {sent && <Alert kind="success">{t("auth.resetSent")}{sent.devLink && <> <br />{t("auth.emailNotConfigured")} <a className="break-all underline" href={sent.devLink}>{sent.devLink}</a></>}</Alert>}
        <Field label={t("auth.email")} htmlFor="email"><input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} /></Field>
        <button className={`${btnPrimary} w-full`} disabled={busy}>{busy && <Spinner className="h-4 w-4" />} {t("auth.sendReset")}</button>
        <Link href="/login" className="block text-center text-sm font-medium text-electric hover:underline">{t("auth.backToLogin")}</Link>
      </form>
    </AuthShell>
  );
}

function ResetInner() {
  const t = useT();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setFields({});
    try {
      await api("/api/auth/reset", { body: { token, password, confirmPassword } });
      setDone(true);
    } catch (err) {
      setFields(fieldErrors(t, err));
      setError(errText(t, err instanceof ClientApiError ? err.code : "network"));
    }
    setBusy(false);
  }
  return (
    <AuthShell title={t("auth.resetTitle")}>
      {done ? (
        <div className="space-y-4"><Alert kind="success">{t("auth.resetDone")}</Alert><Link href="/login" className={`${btnPrimary} w-full`}>{t("auth.loginBtn")}</Link></div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && <Alert kind="error">{error}</Alert>}
          <Field label={t("auth.newPassword")} htmlFor="np" error={fields.password} hint={t("auth.passwordHint")}><PasswordInput id="np" value={password} onChange={setPassword} autoComplete="new-password" /></Field>
          <Field label={t("auth.confirmPassword")} htmlFor="cp" error={fields.confirmPassword}><PasswordInput id="cp" value={confirmPassword} onChange={setConfirm} autoComplete="new-password" /></Field>
          <button className={`${btnPrimary} w-full`} disabled={busy}>{busy && <Spinner className="h-4 w-4" />} {t("auth.resetBtn")}</button>
        </form>
      )}
    </AuthShell>
  );
}
export const ResetForm = () => <Suspense><ResetInner /></Suspense>;

function VerifyInner() {
  const t = useT();
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<"loading" | "ok" | "fail">("loading");
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    api("/api/auth/verify", { body: { token } }).then(() => setState("ok")).catch(() => setState("fail"));
  }, [token]);
  return (
    <AuthShell title={t("nav.register")}>
      {state === "loading" && <p className="flex items-center gap-2 text-sm text-slate-600"><Spinner className="h-4 w-4" /> {t("auth.verifying")}</p>}
      {state === "ok" && <div className="space-y-4"><Alert kind="success">{t("auth.verified")}</Alert><Link href="/login" className={`${btnPrimary} w-full`}>{t("auth.loginBtn")}</Link></div>}
      {state === "fail" && <div className="space-y-4"><Alert kind="error">{t("auth.verifyFailed")} {t("errors.token_invalid")}</Alert><Link href="/login" className={`${btnSecondary} w-full`}>{t("auth.backToLogin")}</Link></div>}
    </AuthShell>
  );
}
export const VerifyView = () => <Suspense><VerifyInner /></Suspense>;
