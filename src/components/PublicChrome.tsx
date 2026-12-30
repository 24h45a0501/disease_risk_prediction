"use client";
import { useState } from "react";
import Link from "next/link";
import { Menu, X, PhoneCall } from "lucide-react";
import { LangSwitcher, Logo } from "@/components/ui";
import { useT } from "@/lib/useT";

export function PublicNav({ authed, dark = true }: { authed: boolean; dark?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const link = `text-sm font-medium transition ${dark ? "text-slate-200 hover:text-white" : "text-slate-700 hover:text-electric"}`;
  return (
    <header className={`sticky top-0 z-40 border-b backdrop-blur-xl ${dark ? "border-white/10 bg-navy-950/70" : "border-slate-200 bg-white/80"}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">{t("nav.skip")}</a>
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Logo dark={dark} />
        <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
          <Link href="/#how" className={link}>{t("nav.howItWorks")}</Link>
          <Link href="/#features" className={link}>{t("nav.features")}</Link>
          <Link href="/#assistant" className={link}>{t("nav.ai")}</Link>
          <Link href="/contact" className={link}>{t("nav.contact")}</Link>
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          <LangSwitcher dark={dark} />
          {authed ? (
            <Link href="/dashboard" className="rounded-xl bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600">{t("nav.dashboard")}</Link>
          ) : (
            <>
              <Link href="/login" className={link}>{t("nav.login")}</Link>
              <Link href="/register" className="rounded-xl bg-electric px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-600">{t("nav.register")}</Link>
            </>
          )}
        </div>
        <button className={`md:hidden ${dark ? "text-white" : "text-slate-900"}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={t("nav.menu")}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div className={`space-y-3 border-t px-4 py-4 md:hidden ${dark ? "border-white/10 bg-navy-950" : "border-slate-200 bg-white"}`}>
          <Link href="/#how" className={`block ${link}`} onClick={() => setOpen(false)}>{t("nav.howItWorks")}</Link>
          <Link href="/#features" className={`block ${link}`} onClick={() => setOpen(false)}>{t("nav.features")}</Link>
          <Link href="/#assistant" className={`block ${link}`} onClick={() => setOpen(false)}>{t("nav.ai")}</Link>
          <LangSwitcher dark={dark} />
          {authed ? (
            <Link href="/dashboard" className="block rounded-xl bg-electric px-4 py-2 text-center text-sm font-semibold text-white">{t("nav.dashboard")}</Link>
          ) : (
            <div className="flex gap-2">
              <Link href="/login" className="flex-1 rounded-xl border border-slate-400 px-4 py-2 text-center text-sm font-semibold text-slate-400">{t("nav.login")}</Link>
              <Link href="/register" className="flex-1 rounded-xl bg-electric px-4 py-2 text-center text-sm font-semibold text-white">{t("nav.register")}</Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

export function Footer() {
  const t = useT();
  return (
    <footer className="border-t border-white/10 bg-navy-950 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo dark />
          <p className="mt-3 max-w-md text-sm text-slate-400">{t("landing.footerAbout")}</p>
          <p className="mt-2 text-sm font-medium text-cyan-glow">{t("common.tagline")}</p>
          <p className="mt-4 flex items-center gap-2 text-sm text-red-300"><PhoneCall className="h-4 w-4" /> {t("common.emergencyBanner")}</p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">{t("landing.project")}</h3>
          <p className="text-sm text-slate-400">{t("landing.projectText")}</p>
          <p className="mt-3 text-xs text-slate-500">K. Santhosh Vardhan · I. Harshini · K. Shailaja · V. Mounika</p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">{t("nav.contact")}</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/contact" className="hover:text-white">{t("nav.contact")}</Link></li>
            <li><Link href="/privacy" className="hover:text-white">{t("nav.privacy")}</Link></li>
            <li><Link href="/terms" className="hover:text-white">{t("nav.terms")}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} HealthAI. {t("landing.rights")} · {t("common.notDiagnosis")}
      </div>
    </footer>
  );
}
