"use client";
import dynamic from "next/dynamic";
import { Footer, PublicNav } from "@/components/PublicChrome";
import { useT } from "@/lib/useT";

const HeartbeatBackground = dynamic(() => import("@/components/HeartbeatBackground"), { ssr: false });

export function LegalPage({ kind }: { kind: "privacy" | "terms" | "contact" }) {
  const t = useT();
  return (
    <div className="relative bg-navy-950 text-white">
      <HeartbeatBackground />
      <div className="relative z-10">
      <PublicNav authed={false} />
      <main id="main" className="mx-auto min-h-[60vh] max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-bold">{t(`legal.${kind}Title`)}</h1>
        <p className="mt-5 leading-relaxed text-slate-300">{t(`legal.${kind}Text`)}</p>
        {kind === "contact" && <p className="mt-6 text-sm text-slate-400">{t("common.notDiagnosis")} {t("common.emergencyBanner")}</p>}
      </main>
      <Footer />
      </div>
    </div>
  );
}
