"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3, Bell, BookOpen, Bot, Boxes, ClipboardList, FileText, LayoutDashboard, LogOut, Menu, MessageCircle, PhoneCall,
  Settings, ShieldCheck, Stethoscope, Type, X, Contrast as ContrastIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useApp } from "@/components/Providers";
import { Alert, LangSwitcher, Logo, Spinner } from "@/components/ui";
import { api, useFetch, type Me } from "@/lib/client";
import { useT } from "@/lib/useT";

const ChatPanel = dynamic(() => import("@/components/ChatPanel"), { ssr: false });

type MeCtx = { me: Me; reload: () => void };
const MeContext = createContext<MeCtx | null>(null);
export function useMe() {
  const c = useContext(MeContext);
  if (!c) throw new Error("useMe outside AppShell");
  return c;
}

const NAV = [
  { href: "/dashboard", icon: LayoutDashboard, k: "dashboard" },
  { href: "/assessment", icon: ClipboardList, k: "assessment" },
  { href: "/reports", icon: FileText, k: "reports" },
  { href: "/analytics", icon: BarChart3, k: "analytics" },
  { href: "/body", icon: Boxes, k: "body" },
  { href: "/assistant", icon: Bot, k: "ai" },
  { href: "/consultation", icon: Stethoscope, k: "consultation" },
  { href: "/learn", icon: BookOpen, k: "learn" },
  { href: "/notifications", icon: Bell, k: "notifications" },
  { href: "/settings", icon: Settings, k: "settings" },
] as const;

export default function AppShell({ children }: { children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const { a11y, setA11y } = useApp();
  const { data, error, reload } = useFetch<Me>("/api/me");
  const [open, setOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (error?.status === 401) router.replace("/login");
  }, [error, router]);
  // Apply the stored accessibility preferences once the profile is loaded.
  useEffect(() => {
    if (data && (data.prefs.largeText !== a11y.large || data.prefs.highContrast !== a11y.contrast)) {
      setA11y({ large: data.prefs.largeText, contrast: data.prefs.highContrast });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.prefs.largeText, data?.prefs.highContrast]);

  if (!data) {
    return <div className="grid min-h-screen place-items-center"><Spinner className="h-8 w-8 text-electric" /></div>;
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST", body: {} }).catch(() => {});
    router.push("/");
    router.refresh();
  }
  async function toggleA11y(kind: "large" | "contrast") {
    const next = { ...a11y, [kind]: !a11y[kind] };
    setA11y(next);
    api("/api/me", { method: "PATCH", body: { prefs: { largeText: next.large, highContrast: next.contrast } } }).catch(() => {});
  }
  async function resend() {
    const r = await api<{ devLink?: string }>("/api/auth/resend", { body: { email: data!.user.email } }).catch(() => null);
    setVerifyMsg(r ? t("auth.resent") + (r.devLink ? ` ${r.devLink}` : "") : t("errors.server_error"));
  }

  const items = [
    ...NAV,
    ...(data.user.role === "admin" ? [{ href: "/admin", icon: ShieldCheck, k: "admin" } as const] : []),
    ...(data.user.role === "admin" || data.user.role === "doctor" ? [{ href: "/doctor", icon: Stethoscope, k: "doctor" } as const] : []),
  ];
  const sidebar = (
    <nav aria-label="Main" className="flex h-full flex-col">
      <div className="px-5 py-5"><Logo dark /></div>
      <ul className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {items.map((it) => {
          const active = path === it.href || path.startsWith(it.href + "/");
          return (
            <li key={it.href}>
              <Link href={it.href} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active ? "bg-electric text-white shadow-lg shadow-blue-600/30" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>
                <it.icon className="h-[18px] w-[18px]" />
                <span className="flex-1">{t(`nav.${it.k}`)}</span>
                {it.k === "notifications" && data.unread > 0 && <span className="rounded-full bg-cyan-glow px-1.5 py-0.5 text-[10px] font-bold text-navy-950">{data.unread}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="m-3 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">
        <Link href="/emergency" className="flex items-center gap-2 font-semibold"><PhoneCall className="h-4 w-4" /> {t("nav.emergency")}: 108 / 112</Link>
      </div>
    </nav>
  );

  return (
    <MeContext.Provider value={{ me: data, reload }}>
      <div className="app-surface min-h-screen lg:pl-64">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[60] focus:rounded focus:bg-white focus:p-2">{t("nav.skip")}</a>
        <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 bg-navy-900 lg:block">{sidebar}</aside>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} aria-label={t("common.close")} />
            <aside className="relative h-full w-72 bg-navy-900">
              <button onClick={() => setOpen(false)} className="absolute right-3 top-4 text-white" aria-label={t("common.close")}><X /></button>
              {sidebar}
            </aside>
          </div>
        )}

        <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label={t("nav.menu")}><Menu /></button>
          <div className="lg:hidden"><Logo /></div>
          <div className="flex-1" />
          <div className="hidden sm:block"><LangSwitcher /></div>
          <button onClick={() => toggleA11y("large")} aria-pressed={a11y.large} title={t("settings.largeText")} className={`rounded-lg p-2 ${a11y.large ? "bg-blue-50 text-electric" : "text-slate-600 hover:bg-slate-100"}`}><Type className="h-5 w-5" /><span className="sr-only">{t("settings.largeText")}</span></button>
          <button onClick={() => toggleA11y("contrast")} aria-pressed={a11y.contrast} title={t("settings.highContrast")} className={`hidden rounded-lg p-2 sm:block ${a11y.contrast ? "bg-blue-50 text-electric" : "text-slate-600 hover:bg-slate-100"}`}><ContrastIcon className="h-5 w-5" /><span className="sr-only">{t("settings.highContrast")}</span></button>
          <Link href="/notifications" className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label={t("nav.notifications")}>
            <Bell className="h-5 w-5" />
            {data.unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{data.unread}</span>}
          </Link>
          <Link href="/settings" className="flex items-center gap-2 rounded-xl p-1 hover:bg-slate-100">
            {data.profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.profile.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
            ) : (
              <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-electric to-cyan-glow text-sm font-bold text-white">{data.profile.fullName.charAt(0).toUpperCase()}</span>
            )}
            <span className="hidden max-w-[10rem] truncate text-sm font-medium text-slate-800 md:block">{data.profile.fullName}</span>
          </Link>
          <button onClick={logout} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" title={t("nav.logout")}><LogOut className="h-5 w-5" /><span className="sr-only">{t("nav.logout")}</span></button>
        </header>

        <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          {!data.user.emailVerified && data.emailConfigured && (
            <div className="no-print mb-5">
              <Alert kind="warn">
                {t("auth.verifyBanner")} <button onClick={resend} className="font-semibold underline">{t("auth.resend")}</button>
                {verifyMsg && <span className="mt-1 block break-all text-xs">{verifyMsg}</span>}
              </Alert>
            </div>
          )}
          {children}
        </main>

        {/* Floating assistant, available on every signed-in page */}
        {path !== "/assistant" && path !== "/consultation" && (
          <div className="no-print">
            {chatOpen && (
              <section aria-label={t("chat.title")} className="fixed inset-x-3 bottom-20 z-40 flex h-[70vh] max-h-[640px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:inset-x-auto sm:right-5 sm:w-[400px]">
                <div className="flex items-center justify-between bg-gradient-to-r from-navy-900 to-navy-700 px-4 py-3 text-white">
                  <div className="flex items-center gap-2"><Bot className="h-5 w-5 text-cyan-glow" /><div><p className="text-sm font-semibold">{t("chat.title")}</p><p className="text-[11px] text-slate-300">AI · {t("common.notDiagnosis")}</p></div></div>
                  <button onClick={() => setChatOpen(false)} aria-label={t("common.close")}><X className="h-5 w-5" /></button>
                </div>
                <ChatPanel compact suggestions={[t("chat.q1"), t("chat.q2"), t("chat.q4"), t("chat.q5")]} className="flex-1" />
              </section>
            )}
            <button onClick={() => setChatOpen(!chatOpen)} aria-expanded={chatOpen} className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-gradient-to-r from-electric to-cyan-glow px-4 py-3 text-sm font-semibold text-white shadow-xl shadow-blue-600/40 hover:scale-105">
              {chatOpen ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}<span className="hidden sm:inline">{t("chat.title")}</span>
            </button>
          </div>
        )}
      </div>
    </MeContext.Provider>
  );
}
