"use client";
import { AlertOctagon, Ambulance, HeartHandshake, PhoneCall, ShieldAlert } from "lucide-react";
import { Alert, Card } from "@/components/ui";
import { useT } from "@/lib/useT";

export default function EmergencyPage() {
  const t = useT();
  const nums = [
    { icon: PhoneCall, label: t("emergency.national"), n: "112" },
    { icon: Ambulance, label: t("emergency.ambulance"), n: "108" },
    { icon: HeartHandshake, label: t("emergency.mental"), n: "14416" },
    { icon: ShieldAlert, label: t("emergency.women"), n: "181" },
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-red-700 to-red-500 p-6 text-white">
        <h1 className="flex items-center gap-2 text-2xl font-bold"><AlertOctagon className="h-6 w-6" /> {t("emergency.title")}</h1>
        <p className="mt-2 text-sm text-red-50">{t("emergency.text")}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {nums.map((n) => (
          <Card key={n.n} className="flex items-center gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-red-100 text-red-600"><n.icon /></span>
            <div className="flex-1"><p className="text-sm text-slate-600">{n.label}</p><a href={`tel:${n.n}`} className="text-3xl font-extrabold text-red-600 hover:underline">{n.n}</a></div>
          </Card>
        ))}
      </div>
      <Alert kind="warn">{t("emergency.other")} {t("emergency.disclaimer")}</Alert>
    </div>
  );
}
