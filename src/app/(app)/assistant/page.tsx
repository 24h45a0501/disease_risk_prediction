"use client";
import Link from "next/link";
import { BookOpen, Bot, HeartPulse, ShieldAlert } from "lucide-react";
import ChatPanel from "@/components/ChatPanel";
import { Card } from "@/components/ui";
import { useT } from "@/lib/useT";

export default function AssistantPage() {
  const t = useT();
  const qs = ["q1", "q2", "q3", "q4", "q5", "q6", "q7"].map((k) => t(`chat.${k}`));
  const cards = [
    { icon: HeartPulse, q: t("chat.q4"), cat: "symptoms" },
    { icon: BookOpen, q: t("chat.q6"), cat: "disease" },
    { icon: Bot, q: t("chat.q3"), cat: "lifestyle" },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-navy-900"><Bot className="h-6 w-6 text-electric" /> {t("chat.title")}</h1>
        <p className="mb-4 mt-1 text-sm text-slate-600">{t("chat.subtitle")}</p>
        <div className="flex h-[calc(100vh-14rem)] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm">
          <ChatPanel kind="assistant" suggestions={qs} className="h-full bg-slate-50" />
        </div>
      </div>
      <div className="space-y-4 lg:pt-[4.5rem]">
        <Card className="border-red-200 bg-red-50">
          <h2 className="flex items-center gap-2 font-semibold text-red-800"><ShieldAlert className="h-4 w-4" /> {t("emergency.title")}</h2>
          <p className="mt-2 text-sm text-red-900">{t("emergency.text")}</p>
          <Link href="/emergency" className="mt-2 inline-block text-sm font-semibold text-red-700 underline">108 / 112 →</Link>
        </Card>
        <h2 className="font-semibold text-navy-900">{t("chat.cards")}</h2>
        {cards.map((c) => (
          <Link key={c.cat} href={`/learn?cat=${c.cat}`} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-electric hover:shadow-md">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-electric"><c.icon className="h-5 w-5" /></span>
            <div><p className="text-sm font-semibold text-slate-900">{c.q}</p><p className="text-xs text-electric">{t(`learn.cat_${c.cat}`)} →</p></div>
          </Link>
        ))}
      </div>
    </div>
  );
}
