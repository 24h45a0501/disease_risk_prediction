import { makeT } from "@/i18n/fixed";
import { CATEGORY_VALIDATION, THRESHOLDS, TYPICAL, paramStatus } from "@/lib/health";
import { FIELDS } from "@/ml/features";
import type { AssessmentItem } from "@/lib/client";

const COLORS = { low: "#059669", moderate: "#d97706", high: "#dc2626" } as const;

/** Printable report. Uses inline hex styles only so it renders identically in print and in PDF capture. */
export default function ReportView({ item, lang, name, dob }: { item: AssessmentItem; lang: "en" | "te"; name: string; dob?: string | null }) {
  const t = makeT(lang);
  const r = item.result;
  const pct = Math.round(r.probability * 100);
  const color = COLORS[r.riskCategory];
  const rate = Math.round((CATEGORY_VALIDATION.find((c) => c.category === r.riskCategory)?.observedPositiveRate ?? 0) * 100);
  const date = new Date(item.createdAt).toLocaleString(lang === "te" ? "te-IN" : "en-IN", { dateStyle: "long", timeStyle: "short" });
  const h2 = { fontSize: 15, fontWeight: 700, color: "#0a1330", margin: "18px 0 8px", borderBottom: "1px solid #e2e8f0", paddingBottom: 4 } as const;
  const maxC = Math.max(...r.contributions.map((c) => Math.abs(c.contribution)), 0.0001);
  return (
    <div id="report-print" style={{ width: 794, background: "#ffffff", color: "#0f172a", fontFamily: "Inter, 'Noto Sans Telugu', 'Nirmala UI', Arial, sans-serif", fontSize: 12.5, lineHeight: 1.55, padding: "36px 44px", boxSizing: "border-box" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "3px solid #2f6bff", paddingBottom: 12 }}>
        <div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#0a1330" }}>Health<span style={{ color: "#0ea5e9" }}>AI</span></div>
          <div style={{ fontSize: 11, color: "#64748b" }}>{t("common.tagline")}</div>
        </div>
        <div style={{ textAlign: "right", fontSize: 11, color: "#475569" }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "#0a1330" }}>{t("result.report")}</div>
          <div>{t("result.generated")}: {date}</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 24, marginTop: 14, fontSize: 12 }}>
        <div><b>{t("result.patient")}:</b> {name}</div>
        {dob && <div><b>{t("auth.dob")}:</b> {dob}</div>}
        <div><b>{t("result.model")}:</b> {r.modelName} · {item.modelVersion}</div>
      </div>

      <div style={{ marginTop: 16, padding: 16, border: `2px solid ${color}`, borderRadius: 12, background: "#f8fafc", display: "flex", gap: 20, alignItems: "center" }}>
        <div style={{ textAlign: "center", minWidth: 130 }}>
          <div style={{ fontSize: 11, color: "#64748b" }}>{t("risk.label")}</div>
          <div style={{ fontSize: 28, fontWeight: 800, color }}>{t(`risk.${r.riskCategory}`)}</div>
          <div style={{ fontSize: 12, color: "#334155" }}>{t("risk.probability")}: <b>{pct}%</b></div>
        </div>
        <div style={{ flex: 1, fontSize: 12.5 }}>
          {t(`risk.${r.riskCategory}Text`)}
          <div style={{ position: "relative", height: 10, borderRadius: 5, overflow: "hidden", marginTop: 12, background: "#e2e8f0", display: "flex" }}>
            <div style={{ width: `${THRESHOLDS.low * 100}%`, background: "#34d399" }} />
            <div style={{ width: `${(THRESHOLDS.high - THRESHOLDS.low) * 100}%`, background: "#fbbf24" }} />
            <div style={{ flex: 1, background: "#f87171" }} />
          </div>
          <div style={{ position: "relative", height: 12 }}><div style={{ position: "absolute", left: `${Math.min(99, pct)}%`, top: 0, width: 3, height: 12, background: "#0a1330" }} /></div>
        </div>
      </div>

      <h2 style={h2}>{t("result.params")}</h2>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <tbody>
          {FIELDS.filter((f) => item.inputs[f.key] !== undefined).map((f) => {
            const val = item.inputs[f.key] as number;
            const st = paramStatus(f.key, val);
            return (
              <tr key={f.key} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "5px 0", width: "40%" }}>{t(`fields.${f.key}.label`)}</td>
                <td style={{ padding: "5px 0", fontWeight: 700 }}>{val} {f.unit}</td>
                <td style={{ padding: "5px 0", color: "#64748b", fontSize: 11 }}>{f.reference ? t(`refs.${f.reference.note}`) : ""}</td>
                <td style={{ padding: "5px 0", textAlign: "right", color: st === "within" ? "#059669" : st ? "#d97706" : "#94a3b8", fontWeight: 600 }}>{st ? t(`refs.${st}`) : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {r.imputedFields.length > 0 && <p style={{ fontSize: 11, color: "#92400e", marginTop: 6 }}>{t("result.imputed", { fields: r.imputedFields.map((k) => t(`fields.${k}.label`)).join(", ") })}</p>}

      <h2 style={h2}>{t("result.factors")}</h2>
      <p style={{ fontSize: 11, color: "#64748b", margin: "0 0 6px" }}>{t("result.factorsSub")}</p>
      {r.contributions.map((c) => {
        const up = c.contribution > 0.05, down = c.contribution < -0.05;
        return (
          <div key={c.key} style={{ display: "flex", alignItems: "center", gap: 8, margin: "4px 0" }}>
            <div style={{ width: 200, fontSize: 11.5 }}>{t(`fields.${c.key}.label`)}</div>
            <div style={{ flex: 1, height: 8, background: "#f1f5f9", borderRadius: 4, position: "relative" }}>
              <div style={{ position: "absolute", top: 0, height: 8, borderRadius: 4, background: up ? "#ef4444" : down ? "#10b981" : "#94a3b8", width: `${(Math.abs(c.contribution) / maxC) * 50}%`, [c.contribution >= 0 ? "left" : "right"]: "50%" }} />
              <div style={{ position: "absolute", left: "50%", top: -2, width: 1, height: 12, background: "#94a3b8" }} />
            </div>
            <div style={{ width: 120, fontSize: 11, color: up ? "#dc2626" : down ? "#059669" : "#64748b", textAlign: "right" }}>{up ? t("result.raises") : down ? t("result.lowers") : t("result.neutral")}</div>
            <div style={{ width: 80, fontSize: 11, color: "#64748b", textAlign: "right" }}>{t("result.typical")}: {TYPICAL[c.key]?.toFixed(c.key === "pedigree" ? 2 : 0)}</div>
          </div>
        );
      })}

      <h2 style={h2}>{t("result.explanation")}</h2>
      <p style={{ margin: 0 }}>{t("result.explainText", { model: r.modelName, p: pct, low: Math.round(THRESHOLDS.low * 100), high: Math.round(THRESHOLDS.high * 100), rate, cat: t(`risk.${r.riskCategory}`) })}</p>

      <h2 style={h2}>{t("result.prevention")}</h2>
      <ul style={{ margin: 0, paddingLeft: 18 }}>{["prev1", "prev2", "prev3", "prev4"].map((k) => <li key={k}>{t(`result.${k}`)}</li>)}</ul>

      <div style={{ marginTop: 18, padding: 12, background: "#fffbeb", border: "1px solid #fcd34d", borderRadius: 8, fontSize: 11.5, color: "#78350f" }}>
        <b>{t("result.limitation")}:</b> {t("assess.maleNote")}<br /><br />{t("result.disclaimer")} {t("common.emergencyBanner")}
      </div>
    </div>
  );
}
