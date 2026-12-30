"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, BarChart3, BookOpen, Bot, Brain, CheckCircle2, ClipboardList, Lock, ShieldAlert, Sparkles, Stethoscope, UserRoundCheck, Boxes } from "lucide-react";
import { Footer, PublicNav } from "@/components/PublicChrome";
import { useT } from "@/lib/useT";

const Body3D = dynamic(() => import("@/components/Body3D"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse rounded-3xl bg-white/5" /> });
const HeartbeatBackground = dynamic(() => import("@/components/HeartbeatBackground"), { ssr: false });

const fadeUp = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" } };

export default function Landing({ authed }: { authed: boolean }) {
  const t = useT();
  const features = [
    { icon: ClipboardList, k: "f1" }, { icon: Bot, k: "f2" }, { icon: Boxes, k: "f3" },
    { icon: BarChart3, k: "f4" }, { icon: BookOpen, k: "f5" }, { icon: Lock, k: "f6" },
  ];
  const steps = [
    { icon: Stethoscope, k: "step1" }, { icon: Brain, k: "step2" }, { icon: UserRoundCheck, k: "step3" },
  ];
  return (
    <div className="relative bg-navy-950 text-white">
      <HeartbeatBackground />
      <div className="relative z-10">
        <PublicNav authed={authed} />
        <main id="main">
          {/* Hero */}
          <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-24 pt-16 sm:px-6 lg:grid-cols-2 lg:pt-24">
            <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
              <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-cyan-200">
                <Sparkles className="h-3.5 w-3.5" /> {t("landing.badge")}
              </span>
              <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                {t("landing.heroTitle1")}<br />
                <span className="bg-gradient-to-r from-electric to-cyan-glow bg-clip-text text-transparent">{t("landing.heroTitle2")}</span><br />
                {t("landing.heroTitle3")}
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">{t("landing.heroSub")}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href={authed ? "/assessment" : "/register"} className="group inline-flex items-center gap-2 rounded-2xl bg-electric px-7 py-3.5 text-sm font-semibold shadow-xl shadow-blue-600/40 transition hover:bg-blue-600">
                  {t("landing.start")} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <a href="#how" className="glass inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-semibold transition hover:bg-white/10">{t("landing.explore")}</a>
              </div>
              <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-slate-400">
                <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> {t("landing.mlPoint2")}</span>
                <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> {t("landing.mlPoint1")}</span>
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.15 }} className="relative">
              <div className="glass relative h-[420px] overflow-hidden rounded-[2rem] shadow-2xl shadow-blue-950/50 sm:h-[520px]">
                <Body3D interactive={false} autoRotate enableZoom={false} className="h-full w-full" />
                <p className="absolute inset-x-0 bottom-3 text-center text-xs text-slate-300">{t("landing.demoNote")}</p>
              </div>
            </motion.div>
          </section>

          {/* How it works */}
          <section id="how" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
            <motion.div {...fadeUp}>
              <h2 className="text-center text-3xl font-bold tracking-tight">{t("landing.howTitle")}</h2>
              <p className="mx-auto mt-3 max-w-2xl text-center text-slate-400">{t("landing.howSub")}</p>
            </motion.div>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {steps.map((s, i) => (
                <motion.div key={s.k} {...fadeUp} transition={{ delay: i * 0.1 }} className="glass group rounded-3xl p-7 transition hover:bg-white/10">
                  <div className="mb-5 flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-electric to-cyan-glow shadow-lg shadow-blue-600/30"><s.icon className="h-6 w-6" /></span>
                    <span className="text-4xl font-black text-white/15">0{i + 1}</span>
                  </div>
                  <h3 className="text-lg font-semibold">{t(`landing.${s.k}`)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{t(`landing.${s.k}d`)}</p>
                </motion.div>
              ))}
            </div>
          </section>

          {/* Features */}
          <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
            <motion.div {...fadeUp}>
              <h2 className="text-center text-3xl font-bold tracking-tight">{t("landing.featTitle")}</h2>
            </motion.div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f, i) => (
                <motion.div key={f.k} {...fadeUp} transition={{ delay: (i % 3) * 0.08 }} className="group rounded-3xl border border-white/10 bg-white/[0.04] p-7 backdrop-blur transition hover:border-cyan-glow/40 hover:bg-white/[0.08]">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 transition group-hover:bg-electric/30"><f.icon className="h-6 w-6 text-cyan-glow" /></span>
                  <h3 className="mt-5 text-lg font-semibold">{t(`landing.${f.k}`)}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{t(`landing.${f.k}d`)}</p>
                </motion.div>
              ))}
            </div>
          </section>

          {/* AI assistant + ML */}
          <section id="assistant" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <motion.div {...fadeUp} className="glass rounded-[2rem] p-8">
                <Bot className="h-10 w-10 text-cyan-glow" />
                <h2 className="mt-5 text-2xl font-bold tracking-tight">{t("landing.aiTitle")}</h2>
                <p className="mt-3 leading-relaxed text-slate-300">{t("landing.aiText")}</p>
                <div className="mt-6 space-y-3 text-sm">
                  <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-electric px-4 py-2.5">{t("chat.q1")}</div>
                  <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-white/10 px-4 py-2.5 text-slate-200">{t("chat.welcome")}</div>
                </div>
                <Link href={authed ? "/assistant" : "/register"} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-cyan-glow hover:underline">{t("chat.open")} <ArrowRight className="h-4 w-4" /></Link>
              </motion.div>
              <motion.div {...fadeUp} transition={{ delay: 0.1 }} className="glass rounded-[2rem] p-8">
                <Brain className="h-10 w-10 text-cyan-glow" />
                <h2 className="mt-5 text-2xl font-bold tracking-tight">{t("landing.mlTitle")}</h2>
                <p className="mt-3 leading-relaxed text-slate-300">{t("landing.mlText")}</p>
                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  {["mlPoint1", "mlPoint2", "mlPoint3"].map((k) => (
                    <li key={k} className="flex items-start gap-2.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />{t(`landing.${k}`)}</li>
                  ))}
                </ul>
              </motion.div>
            </div>
          </section>

          {/* Safety */}
          <section className="mx-auto max-w-4xl px-4 pb-24 sm:px-6">
            <motion.div {...fadeUp} className="rounded-3xl border border-amber-400/30 bg-amber-400/10 p-7 backdrop-blur">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-amber-200"><ShieldAlert className="h-5 w-5" /> {t("landing.safetyTitle")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-amber-50/90">{t("landing.safetyText")}</p>
            </motion.div>
          </section>
        </main>
        <Footer />
      </div>
    </div>
  );
}
