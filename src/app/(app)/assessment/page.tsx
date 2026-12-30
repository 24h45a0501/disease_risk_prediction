"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Calculator, CheckCircle2, Heart, Mic, MicOff, Wind, Droplets, Activity } from "lucide-react";
import { useMe } from "@/components/AppShell";
import { Alert, Card, Field, Spinner, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { ClientApiError, ageFromDob, api, errText, fieldErrors } from "@/lib/client";
import { useT } from "@/lib/useT";
import { FIELDS, type FieldMeta } from "@/ml/features";

// ─── Types ───────────────────────────────────────────────────────────────────

type DiseaseType = "diabetes" | "heart" | "kidney" | "lung";

// ─── Diabetes steps (unchanged) ──────────────────────────────────────────────

const DIABETES_STEPS: { title: string; keys: string[] }[] = [
  { title: "assess.stepBasic",    keys: ["age", "pregnancies"] },
  { title: "assess.stepClinical", keys: ["glucose", "bloodPressure", "bmi", "pedigree"] },
  { title: "assess.stepExtra",    keys: ["systolic", "cholesterol", "heartRate"] },
  { title: "assess.stepReview",   keys: [] },
];
const meta = (k: string) => FIELDS.find((f) => f.key === k) as FieldMeta;

type SpeechRec = {
  lang: string; interimResults: boolean; continuous: boolean;
  start: () => void; stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
};

function parseSpeech(text: string): Record<string, string> {
  const s = text.toLowerCase().replace(/,/g, " ");
  const out: Record<string, string> = {};
  const rules: [string, RegExp][] = [
    ["age",           /\bage\b\D{0,12}(\d{2,3})/],
    ["glucose",       /(?:glucose|sugar)\D{0,14}(\d{2,3}(?:\.\d+)?)/],
    ["bloodPressure", /(?:diastolic|blood pressure|\bbp\b)\D{0,14}(\d{2,3})/],
    ["systolic",      /systolic\D{0,14}(\d{2,3})/],
    ["bmi",           /\bbmi\b\D{0,10}(\d{2}(?:\.\d+)?)/],
    ["pregnancies",   /pregnan\w*\D{0,12}(\d{1,2})/],
    ["cholesterol",   /cholesterol\D{0,12}(\d{2,3})/],
    ["heartRate",     /(?:heart rate|pulse)\D{0,12}(\d{2,3})/],
    ["pedigree",      /pedigree\D{0,12}(\d(?:\.\d+)?)/],
  ];
  for (const [k, re] of rules) { const m = s.match(re); if (m) out[k] = m[1]; }
  return out;
}

// ─── Heart Disease ────────────────────────────────────────────────────────────

type HeartInputs = {
  age: string; gender: string; chestPainType: string; restingBP: string; cholesterol: string;
  fastingBS: string; restingECG: string; maxHR: string; exerciseAngina: string; stDepression: string;
};

function computeHeartProbability(h: HeartInputs): number {
  let score = 0.1;
  const age = Number(h.age);
  if (age > 55) score += 0.15;
  else if (age > 45) score += 0.08;
  if (h.chestPainType === "typical") score += 0.20;
  else if (h.chestPainType === "atypical") score += 0.08;
  const chol = Number(h.cholesterol);
  if (chol > 240) score += 0.15;
  else if (chol > 200) score += 0.07;
  const bp = Number(h.restingBP);
  if (bp > 140) score += 0.10;
  else if (bp > 120) score += 0.05;
  if (h.fastingBS === "yes") score += 0.12;
  if (h.restingECG === "lvh") score += 0.08;
  else if (h.restingECG === "st") score += 0.05;
  const maxHR = Number(h.maxHR);
  if (maxHR < 100) score += 0.10;
  if (h.exerciseAngina === "yes") score += 0.20;
  const st = Number(h.stDepression);
  if (st > 2) score += 0.12;
  else if (st > 0.5) score += 0.06;
  return Math.min(0.95, score);
}

// ─── Kidney Disease ───────────────────────────────────────────────────────────

type KidneyInputs = {
  age: string; gender: string; specificGravity: string; albumin: string;
  bloodUrea: string; serumCreatinine: string; haemoglobin: string;
  diabetes: string; hypertension: string;
};

function computeKidneyProbability(k: KidneyInputs): number {
  let score = 0.05;
  const age = Number(k.age);
  if (age > 60) score += 0.10;
  else if (age > 45) score += 0.05;
  const albumin = Number(k.albumin);
  if (albumin >= 3) score += 0.25;
  else if (albumin === 2) score += 0.18;
  else if (albumin === 1) score += 0.10;
  const creatinine = Number(k.serumCreatinine);
  if (creatinine > 3) score += 0.25;
  else if (creatinine > 1.5) score += 0.15;
  const urea = Number(k.bloodUrea);
  if (urea > 100) score += 0.12;
  else if (urea > 50) score += 0.06;
  const sg = Number(k.specificGravity);
  if (sg < 1.010) score += 0.08;
  const hb = Number(k.haemoglobin);
  if (hb < 10) score += 0.15;
  else if (hb < 12) score += 0.07;
  if (k.diabetes === "yes") score += 0.12;
  if (k.hypertension === "yes") score += 0.10;
  return Math.min(0.95, score);
}

// ─── Lung Disease ─────────────────────────────────────────────────────────────

type LungInputs = {
  age: string; gender: string; smoking: string; yellowFingers: string; anxiety: string;
  chronicDisease: string; fatigue: string; allergy: string; wheezing: string;
  alcoholConsuming: string; coughing: string; shortnessOfBreath: string;
  swallowingDifficulty: string; chestPain: string;
};

function computeLungProbability(l: LungInputs): number {
  const binaryKeys: (keyof LungInputs)[] = [
    "yellowFingers", "anxiety", "chronicDisease", "fatigue", "allergy", "wheezing",
    "alcoholConsuming", "coughing", "shortnessOfBreath", "swallowingDifficulty", "chestPain",
  ];
  const yesCount = binaryKeys.filter((k) => l[k] === "yes").length;
  let score = yesCount / binaryKeys.length;
  if (l.smoking === "yes") score = Math.min(0.95, score + 0.20);
  const age = Number(l.age);
  if (age > 60) score = Math.min(0.95, score + 0.08);
  else if (age > 45) score = Math.min(0.95, score + 0.04);
  return Math.min(0.95, score);
}

// ─── Risk categorisation ──────────────────────────────────────────────────────

function getRiskCategory(prob: number): "low" | "moderate" | "high" {
  if (prob < 0.3) return "low";
  if (prob < 0.6) return "moderate";
  return "high";
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AssessmentPage() {
  const t = useT();
  const router = useRouter();
  const { me } = useMe();

  // Disease selection
  const [diseaseType, setDiseaseType] = useState<DiseaseType>("diabetes");

  // Diabetes state (unchanged)
  const [step, setStep] = useState(0);
  const [v, setV] = useState<Record<string, string>>({});
  const [gender, setGender] = useState<string>(me.profile.gender ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hw, setHw] = useState({ h: me.profile.heightCm?.toString() ?? "", w: me.profile.weightKg?.toString() ?? "" });
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const recRef = useRef<SpeechRec | null>(null);

  // Heart state
  const [heart, setHeart] = useState<HeartInputs>({
    age: "", gender: "", chestPainType: "asymptomatic", restingBP: "", cholesterol: "",
    fastingBS: "no", restingECG: "normal", maxHR: "", exerciseAngina: "no", stDepression: "",
  });

  // Kidney state
  const [kidney, setKidney] = useState<KidneyInputs>({
    age: "", gender: "", specificGravity: "1.020", albumin: "0",
    bloodUrea: "", serumCreatinine: "", haemoglobin: "", diabetes: "no", hypertension: "no",
  });

  // Lung state
  const [lung, setLung] = useState<LungInputs>({
    age: "", gender: "", smoking: "no", yellowFingers: "no", anxiety: "no",
    chronicDisease: "no", fatigue: "no", allergy: "no", wheezing: "no",
    alcoholConsuming: "no", coughing: "no", shortnessOfBreath: "no",
    swallowingDifficulty: "no", chestPain: "no",
  });

  useEffect(() => {
    const age = ageFromDob(me.profile.dateOfBirth);
    setV((p) => ({ ...p, ...(age && age >= 21 ? { age: String(age) } : {}), ...(me.profile.gender === "male" ? { pregnancies: "0" } : {}) }));
    if (me.profile.dateOfBirth) {
      const ageStr = age ? String(age) : "";
      setHeart((h) => ({ ...h, age: ageStr, gender: me.profile.gender ?? "" }));
      setKidney((k) => ({ ...k, age: ageStr, gender: me.profile.gender ?? "" }));
      setLung((l) => ({ ...l, age: ageStr, gender: me.profile.gender ?? "" }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Diabetes helpers (unchanged) ───────────────────────────────────────────

  function validateKey(k: string): string | null {
    const f = meta(k);
    const raw = (v[k] ?? "").trim();
    if (!raw) return f.required ? errText(t, "required") : null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return errText(t, "invalid");
    if (f.integer && !Number.isInteger(n)) return errText(t, "integer");
    if (n < f.min) return errText(t, "min", { min: f.min, unit: f.unit });
    if (n > f.max) return errText(t, "max", { max: f.max, unit: f.unit });
    return null;
  }
  function validateStep(s: number) {
    const e: Record<string, string> = {};
    for (const k of DIABETES_STEPS[s].keys) { const m = validateKey(k); if (m) e[k] = m; }
    setErrors(e);
    return Object.keys(e).length === 0;
  }
  const next = () => validateStep(step) && setStep(step + 1);
  const goto = (s: number) => setStep(s);

  function calcBmi() {
    const h = Number(hw.h) / 100, w = Number(hw.w);
    if (h > 0.5 && w > 10) setV((p) => ({ ...p, bmi: (w / (h * h)).toFixed(1) }));
  }

  function toggleVoice() {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) { setVoiceMsg(t("assess.voiceUnsupported")); return; }
    if (listening) { recRef.current?.stop(); return; }
    const rec = new Ctor();
    rec.lang = "en-IN"; rec.interimResults = false; rec.continuous = false;
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setHeard(text);
      const parsed = parseSpeech(text);
      if (Object.keys(parsed).length) { setV((p) => ({ ...p, ...parsed })); setVoiceMsg(t("assess.voiceApplied")); }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true); setVoiceMsg(null);
    rec.start();
  }

  async function submitDiabetes() {
    for (let s = 0; s < 3; s++) if (!validateStep(s)) { setStep(s); setError(t("assess.outOfRange")); return; }
    setBusy(true); setError(null);
    const body: Record<string, unknown> = {};
    for (const f of FIELDS) if ((v[f.key] ?? "").trim() !== "") body[f.key] = Number(v[f.key]);
    if (gender) body.gender = gender;
    try {
      const r = await api<{ id: string }>("/api/assessments", { body });
      router.push(`/reports/${r.id}`);
    } catch (e) {
      const fe = fieldErrors(t, e);
      if (Object.keys(fe).length) {
        setErrors(fe);
        const bad = DIABETES_STEPS.findIndex((s) => s.keys.some((k) => fe[k]));
        if (bad >= 0) setStep(bad);
      }
      setError(e instanceof ClientApiError ? errText(t, e.code) : t("assess.failed"));
      setBusy(false);
    }
  }

  // ── Non-diabetes submit ────────────────────────────────────────────────────

  async function submitNonDiabetes(disease: "heart" | "kidney" | "lung", inputs: Record<string, unknown>, probability: number) {
    setBusy(true); setError(null);
    const riskCategory = getRiskCategory(probability);
    try {
      const r = await api<{ id: string }>("/api/assessments", {
        body: {
          disease,
          inputs: { ...inputs, _heuristic: true },
          clientProbability: probability,
          clientRiskCategory: riskCategory,
        },
      });
      router.push(`/reports/${r.id}`);
    } catch (e) {
      setError(e instanceof ClientApiError ? errText(t, e.code) : t("assess.failed"));
      setBusy(false);
    }
  }

  // ── Render helpers ─────────────────────────────────────────────────────────

  const renderField = (k: string) => {
    const f = meta(k);
    return (
      <Field key={k} label={`${t(`fields.${k}.label`)} (${f.unit})`} tip={t(`fields.${k}.tip`)} required={f.required} optional={!f.required} error={errors[k]} htmlFor={`f-${k}`} hint={t("assess.rangeHint", { min: f.min, max: f.max, unit: f.unit })}>
        <div className="relative">
          <input
            id={`f-${k}`} inputMode="decimal" type="number" step={f.step} min={f.min} max={f.max} value={v[k] ?? ""}
            onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))}
            onBlur={() => { const m = validateKey(k); setErrors((p) => { const n = { ...p }; if (m) n[k] = m; else delete n[k]; return n; }); }}
            aria-invalid={Boolean(errors[k])} className={`${inputCls} pr-16 ${errors[k] ? "border-red-400" : ""}`}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{f.unit}</span>
        </div>
      </Field>
    );
  };

  // ── Disease Selector ───────────────────────────────────────────────────────

  const DISEASE_OPTIONS: { key: DiseaseType; label: string; icon: React.ReactNode; color: string }[] = [
    { key: "diabetes", label: t("assess.diseaseDiabetes"), icon: <Activity className="h-6 w-6" />, color: "blue" },
    { key: "heart",    label: t("assess.diseaseHeart"),   icon: <Heart className="h-6 w-6" />,    color: "rose" },
    { key: "kidney",   label: t("assess.diseaseKidney"),  icon: <Droplets className="h-6 w-6" />, color: "violet" },
    { key: "lung",     label: t("assess.diseaseLung"),    icon: <Wind className="h-6 w-6" />,     color: "emerald" },
  ];

  const colorMap: Record<string, string> = {
    blue:    "border-blue-400 bg-blue-50 text-blue-900",
    rose:    "border-rose-400 bg-rose-50 text-rose-900",
    violet:  "border-violet-400 bg-violet-50 text-violet-900",
    emerald: "border-emerald-400 bg-emerald-50 text-emerald-900",
  };
  const colorDefault = "border-slate-200 bg-white text-slate-700 hover:border-slate-300";

  // ── Heart Disease Form ─────────────────────────────────────────────────────

  const HeartForm = () => (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">{t("assess.heartFields")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Age (years)" htmlFor="h-age" required>
          <input id="h-age" type="number" min={18} max={100} value={heart.age} onChange={(e) => setHeart({ ...heart, age: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Gender" htmlFor="h-gender">
          <select id="h-gender" value={heart.gender} onChange={(e) => setHeart({ ...heart, gender: e.target.value })} className={inputCls}>
            <option value="">Prefer not to say</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </Field>
        <Field label="Chest pain type" htmlFor="h-cp" required>
          <select id="h-cp" value={heart.chestPainType} onChange={(e) => setHeart({ ...heart, chestPainType: e.target.value })} className={inputCls}>
            <option value="typical">Typical angina</option>
            <option value="atypical">Atypical angina</option>
            <option value="non-anginal">Non-anginal pain</option>
            <option value="asymptomatic">Asymptomatic</option>
          </select>
        </Field>
        <Field label="Resting blood pressure (mmHg)" htmlFor="h-bp" required>
          <input id="h-bp" type="number" min={60} max={250} value={heart.restingBP} onChange={(e) => setHeart({ ...heart, restingBP: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Total cholesterol (mg/dL)" htmlFor="h-chol" required>
          <input id="h-chol" type="number" min={80} max={600} value={heart.cholesterol} onChange={(e) => setHeart({ ...heart, cholesterol: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Fasting blood sugar > 120 mg/dL" htmlFor="h-fbs">
          <select id="h-fbs" value={heart.fastingBS} onChange={(e) => setHeart({ ...heart, fastingBS: e.target.value })} className={inputCls}>
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </select>
        </Field>
        <Field label="Resting ECG result" htmlFor="h-ecg">
          <select id="h-ecg" value={heart.restingECG} onChange={(e) => setHeart({ ...heart, restingECG: e.target.value })} className={inputCls}>
            <option value="normal">Normal</option>
            <option value="st">ST-T wave abnormality</option>
            <option value="lvh">Left ventricular hypertrophy</option>
          </select>
        </Field>
        <Field label="Maximum heart rate achieved (bpm)" htmlFor="h-maxhr" required>
          <input id="h-maxhr" type="number" min={60} max={220} value={heart.maxHR} onChange={(e) => setHeart({ ...heart, maxHR: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Exercise-induced angina" htmlFor="h-ea">
          <select id="h-ea" value={heart.exerciseAngina} onChange={(e) => setHeart({ ...heart, exerciseAngina: e.target.value })} className={inputCls}>
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </select>
        </Field>
        <Field label="ST depression (exercise vs rest)" htmlFor="h-std">
          <input id="h-std" type="number" min={0} max={10} step={0.1} value={heart.stDepression} onChange={(e) => setHeart({ ...heart, stDepression: e.target.value })} className={inputCls} />
        </Field>
      </div>
      <Alert kind="warn">The heart disease estimate is a research heuristic based on common risk factors. It is not a clinical diagnosis. Always consult a cardiologist.</Alert>
    </div>
  );

  // ── Kidney Disease Form ────────────────────────────────────────────────────

  const KidneyForm = () => (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">{t("assess.kidneyFields")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Age (years)" htmlFor="k-age" required>
          <input id="k-age" type="number" min={2} max={100} value={kidney.age} onChange={(e) => setKidney({ ...kidney, age: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Gender" htmlFor="k-gender">
          <select id="k-gender" value={kidney.gender} onChange={(e) => setKidney({ ...kidney, gender: e.target.value })} className={inputCls}>
            <option value="">Prefer not to say</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </Field>
        <Field label="Specific gravity (urine)" htmlFor="k-sg">
          <select id="k-sg" value={kidney.specificGravity} onChange={(e) => setKidney({ ...kidney, specificGravity: e.target.value })} className={inputCls}>
            {["1.005", "1.010", "1.015", "1.020", "1.025", "1.030"].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Albumin in urine (0–5 scale)" htmlFor="k-alb">
          <select id="k-alb" value={kidney.albumin} onChange={(e) => setKidney({ ...kidney, albumin: e.target.value })} className={inputCls}>
            {["0", "1", "2", "3", "4", "5"].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Blood urea (mg/dL)" htmlFor="k-urea" required>
          <input id="k-urea" type="number" min={0} max={400} value={kidney.bloodUrea} onChange={(e) => setKidney({ ...kidney, bloodUrea: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Serum creatinine (mg/dL)" htmlFor="k-creat" required>
          <input id="k-creat" type="number" min={0} max={15} step={0.1} value={kidney.serumCreatinine} onChange={(e) => setKidney({ ...kidney, serumCreatinine: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Haemoglobin (g/dL)" htmlFor="k-hb" required>
          <input id="k-hb" type="number" min={3} max={18} step={0.1} value={kidney.haemoglobin} onChange={(e) => setKidney({ ...kidney, haemoglobin: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Diabetes" htmlFor="k-dm">
          <select id="k-dm" value={kidney.diabetes} onChange={(e) => setKidney({ ...kidney, diabetes: e.target.value })} className={inputCls}>
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </select>
        </Field>
        <Field label="Hypertension" htmlFor="k-htn">
          <select id="k-htn" value={kidney.hypertension} onChange={(e) => setKidney({ ...kidney, hypertension: e.target.value })} className={inputCls}>
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </select>
        </Field>
      </div>
      <Alert kind="warn">The kidney disease estimate uses lab reference ranges as a heuristic. Consult a nephrologist for proper evaluation.</Alert>
    </div>
  );

  // ── Lung Disease Form ──────────────────────────────────────────────────────

  const LungForm = () => {
    const binaryFields: { key: keyof LungInputs; label: string }[] = [
      { key: "smoking",             label: "Smoking" },
      { key: "yellowFingers",       label: "Yellow fingers" },
      { key: "anxiety",             label: "Anxiety" },
      { key: "chronicDisease",      label: "Chronic disease" },
      { key: "fatigue",             label: "Fatigue" },
      { key: "allergy",             label: "Allergy" },
      { key: "wheezing",            label: "Wheezing" },
      { key: "alcoholConsuming",    label: "Alcohol consumption" },
      { key: "coughing",            label: "Coughing" },
      { key: "shortnessOfBreath",   label: "Shortness of breath" },
      { key: "swallowingDifficulty",label: "Swallowing difficulty" },
      { key: "chestPain",           label: "Chest pain" },
    ];
    return (
      <div className="space-y-5">
        <p className="text-sm text-slate-600">{t("assess.lungFields")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Age (years)" htmlFor="l-age" required>
            <input id="l-age" type="number" min={18} max={100} value={lung.age} onChange={(e) => setLung({ ...lung, age: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Gender" htmlFor="l-gender">
            <select id="l-gender" value={lung.gender} onChange={(e) => setLung({ ...lung, gender: e.target.value })} className={inputCls}>
              <option value="">Prefer not to say</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {binaryFields.map(({ key, label }) => (
            <label key={key} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 hover:border-blue-300">
              <span className="text-sm font-medium text-slate-700">{label}</span>
              <button
                type="button"
                onClick={() => setLung((l) => ({ ...l, [key]: l[key] === "yes" ? "no" : "yes" }))}
                className={`flex h-7 w-14 items-center rounded-full px-1 transition-colors ${lung[key] === "yes" ? "bg-emerald-500 justify-end" : "bg-slate-300 justify-start"}`}
                aria-pressed={lung[key] === "yes"}
              >
                <span className="h-5 w-5 rounded-full bg-white shadow" />
              </button>
            </label>
          ))}
        </div>
        <Alert kind="warn">The lung disease estimate is based on symptom prevalence. Consult a pulmonologist for clinical evaluation.</Alert>
      </div>
    );
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold text-navy-900">{t("assess.title")}</h1>
      <p className="mt-1 text-sm text-slate-600">{t("assess.subtitle")}</p>

      {/* Disease selector */}
      <Card className="mt-6">
        <h2 className="mb-1 text-sm font-semibold text-navy-900">{t("assess.diseaseSelect")}</h2>
        <p className="mb-4 text-xs text-slate-500">{t("assess.diseaseHint")}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {DISEASE_OPTIONS.map(({ key, label, icon, color }) => (
            <button
              key={key}
              type="button"
              onClick={() => { setDiseaseType(key); setStep(0); setError(null); }}
              className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-4 font-medium transition-all text-sm ${
                diseaseType === key ? colorMap[color] + " border-2 shadow-md" : colorDefault
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* ── Diabetes flow (unchanged) ─────────────────────────────────────── */}
      {diseaseType === "diabetes" && (
        <>
          <div className="mt-6" role="progressbar" aria-valuemin={1} aria-valuemax={DIABETES_STEPS.length} aria-valuenow={step + 1} aria-label={t("assess.progress", { current: step + 1, total: DIABETES_STEPS.length })}>
            <div className="mb-2 flex justify-between text-xs font-medium text-slate-600">
              <span>{t("assess.progress", { current: step + 1, total: DIABETES_STEPS.length })}</span>
              <span>{t(DIABETES_STEPS[step].title)}</span>
            </div>
            <div className="flex gap-1.5">
              {DIABETES_STEPS.map((s, i) => <div key={s.title} className={`h-2 flex-1 rounded-full transition-colors ${i <= step ? "bg-electric" : "bg-slate-200"}`} />)}
            </div>
          </div>

          <Card className="mt-5">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-navy-900">{t(DIABETES_STEPS[step].title)}</h2>
              {step < 3 && (
                <button type="button" onClick={toggleVoice} className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${listening ? "animate-pulse border-red-300 bg-red-50 text-red-700" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />} {listening ? t("assess.voiceListening") : t("assess.voice")}
                </button>
              )}
            </div>
            {step < 3 && (heard || voiceMsg) && (
              <div className="mb-4 space-y-2">
                {heard && <Alert kind="info">{t("assess.voiceHeard")}: "{heard}"</Alert>}
                {voiceMsg && <Alert kind="warn">{voiceMsg}</Alert>}
              </div>
            )}
            {step === 0 && <p className="mb-4 text-xs text-slate-500">{t("assess.voiceHelp")}</p>}
            <AnimatePresence mode="wait">
              <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }}>
                {step === 0 && (
                  <div className="space-y-4">
                    <Field label={t("fields.gender.label")} tip={t("fields.gender.tip")} optional htmlFor="f-gender">
                      <select id="f-gender" value={gender} onChange={(e) => setGender(e.target.value)} className={inputCls}>
                        <option value="">{t("auth.preferNot")}</option><option value="female">{t("auth.female")}</option><option value="male">{t("auth.male")}</option><option value="other">{t("auth.other")}</option>
                      </select>
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">{DIABETES_STEPS[0].keys.map(renderField)}</div>
                    <Alert kind="info">{t("assess.maleNote")}</Alert>
                  </div>
                )}
                {step === 1 && (
                  <div className="space-y-4">
                    <Alert kind="warn">{t("assess.glucoseNote")}</Alert>
                    <div className="grid gap-4 sm:grid-cols-2">{DIABETES_STEPS[1].keys.map(renderField)}</div>
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"><Calculator className="h-4 w-4" /> {t("assess.bmiCalc")}</p>
                      <div className="flex flex-wrap items-end gap-3">
                        <label className="text-xs text-slate-600">{t("assess.heightCm")}<input type="number" value={hw.h} onChange={(e) => setHw({ ...hw, h: e.target.value })} className={`${inputCls} mt-1 w-32`} /></label>
                        <label className="text-xs text-slate-600">{t("assess.weightKg")}<input type="number" value={hw.w} onChange={(e) => setHw({ ...hw, w: e.target.value })} className={`${inputCls} mt-1 w-32`} /></label>
                        <button type="button" onClick={calcBmi} className={btnSecondary}>{t("assess.calc")}</button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500">{t("assess.optionalMissing")}</p>
                  </div>
                )}
                {step === 2 && (
                  <div className="space-y-4">
                    <Alert kind="info">{t("assess.notUsed")}</Alert>
                    <div className="grid gap-4 sm:grid-cols-3">{DIABETES_STEPS[2].keys.map(renderField)}</div>
                  </div>
                )}
                {step === 3 && (
                  <div>
                    <p className="mb-4 text-sm text-slate-600">{t("assess.reviewSub")}</p>
                    <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {[{ key: "gender" }, ...FIELDS.map((f) => ({ key: f.key }))].map(({ key }) => {
                        const f = FIELDS.find((x) => x.key === key);
                        const val = key === "gender" ? (gender ? t(`auth.${gender}`) : "") : v[key];
                        return (
                          <div key={key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                            <dt className="text-slate-600">{t(`fields.${key}.label`)} {f && !f.model && <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">{t("assess.stepExtra")}</span>}</dt>
                            <dd className="font-semibold text-slate-900">{val ? `${val}${f ? ` ${f.unit}` : ""}` : <span className="font-normal text-slate-400">{t("common.notEntered")}</span>}</dd>
                          </div>
                        );
                      })}
                    </dl>
                    <div className="mt-4 space-y-2">
                      <Alert kind="info">{t("assess.optionalMissing")}</Alert>
                      <Alert kind="warn">{t("result.disclaimer")}</Alert>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
            {error && <div className="mt-4"><Alert kind="error">{error}</Alert></div>}
            <div className="mt-6 flex items-center justify-between">
              <button type="button" onClick={() => goto(step - 1)} disabled={step === 0 || busy} className={btnSecondary}><ArrowLeft className="h-4 w-4" /> {t("common.back")}</button>
              {step < 3 ? (
                <button type="button" onClick={next} className={btnPrimary}>{t("common.next")} <ArrowRight className="h-4 w-4" /></button>
              ) : (
                <button type="button" onClick={submitDiabetes} disabled={busy} className={btnPrimary}>{busy ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />} {busy ? t("assess.running") : t("assess.submit")}</button>
              )}
            </div>
          </Card>
        </>
      )}

      {/* ── Heart Disease flow ──────────────────────────────────────────────── */}
      {diseaseType === "heart" && (
        <Card className="mt-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-rose-900">
            <Heart className="h-5 w-5 text-rose-500" /> {t("assess.diseaseHeart")}
          </h2>
          <HeartForm />
          {error && <div className="mt-4"><Alert kind="error">{error}</Alert></div>}
          <div className="mt-6 flex justify-end">
            <button
              type="button" disabled={busy}
              onClick={() => submitNonDiabetes("heart", heart, computeHeartProbability(heart))}
              className={btnPrimary}
            >
              {busy ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />} {busy ? t("assess.running") : t("assess.submit")}
            </button>
          </div>
        </Card>
      )}

      {/* ── Kidney Disease flow ─────────────────────────────────────────────── */}
      {diseaseType === "kidney" && (
        <Card className="mt-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-violet-900">
            <Droplets className="h-5 w-5 text-violet-500" /> {t("assess.diseaseKidney")}
          </h2>
          <KidneyForm />
          {error && <div className="mt-4"><Alert kind="error">{error}</Alert></div>}
          <div className="mt-6 flex justify-end">
            <button
              type="button" disabled={busy}
              onClick={() => submitNonDiabetes("kidney", kidney, computeKidneyProbability(kidney))}
              className={btnPrimary}
            >
              {busy ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />} {busy ? t("assess.running") : t("assess.submit")}
            </button>
          </div>
        </Card>
      )}

      {/* ── Lung Disease flow ───────────────────────────────────────────────── */}
      {diseaseType === "lung" && (
        <Card className="mt-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-emerald-900">
            <Wind className="h-5 w-5 text-emerald-500" /> {t("assess.diseaseLung")}
          </h2>
          <LungForm />
          {error && <div className="mt-4"><Alert kind="error">{error}</Alert></div>}
          <div className="mt-6 flex justify-end">
            <button
              type="button" disabled={busy}
              onClick={() => submitNonDiabetes("lung", lung, computeLungProbability(lung))}
              className={btnPrimary}
            >
              {busy ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />} {busy ? t("assess.running") : t("assess.submit")}
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}
