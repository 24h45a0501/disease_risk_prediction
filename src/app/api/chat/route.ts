import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assessments, chatMessages, chatSessions, healthResources, predictionResults } from "@/db/schema";
import { handler, readJson } from "@/lib/api";
import { rateLimit, requireUser } from "@/lib/auth";
import { activity } from "@/lib/audit";
import { ensureSeed } from "@/lib/seed";

const TELUGU = /[\u0C00-\u0C7F]/g;
const EMERGENCY =
  /(chest pain|chest pressure|heart attack|can'?t breathe|cannot breathe|difficulty breathing|shortness of breath|stroke|face droop|slurred speech|unconscious|fainted|seizure|severe bleeding|suicid|kill myself|end my life|overdose|poison|vomiting blood|coma|ఛాతీ నొప్పి|ఛాతి నొప్పి|గుండెపోటు|ఊపిరి ఆడ|శ్వాస తీసుకోలేక|పక్షవాతం|స్పృహ|ఆత్మహత్య|మూర్ఛ|తీవ్ర రక్తస్రావం)/i;

const EMERGENCY_TEXT = {
  en: "⚠️ **This may be an emergency.** If you or someone else has these warning signs, call your local emergency number now (India: **108** or **112**) or go to the nearest emergency department. Do not wait for symptoms to pass and do not drive yourself.",
  te: "⚠️ **ఇది అత్యవసర పరిస్థితి కావచ్చు.** మీకు లేదా మరొకరికి ఈ హెచ్చరిక సంకేతాలు ఉంటే వెంటనే అత్యవసర నంబర్‌కు కాల్ చేయండి (భారతదేశం: **108** లేదా **112**) లేదా సమీపంలోని అత్యవసర విభాగానికి వెళ్ళండి. లక్షణాలు తగ్గుతాయేమో అని వేచి చూడకండి, మీరే వాహనం నడపకండి.",
};
const DISCLAIMER = {
  en: "_General health information only — not a diagnosis or a substitute for care from a qualified healthcare professional._",
  te: "_ఇది సాధారణ ఆరోగ్య సమాచారం మాత్రమే — నిర్ధారణ కాదు; అర్హత కలిగిన వైద్యుల సలహాకు ప్రత్యామ్నాయం కాదు._",
};

/** Concept → [pattern, slug, weight]; patterns cover English and Telugu. */
const CONCEPTS: [RegExp, string, number][] = [
  // Diabetes & endocrinology
  [/diabet|sugar|insulin|glucose|type ?[12]|మధుమేహ|చక్కెర|షుగర్|డయాబెటిస్|ఇన్సులిన్/i, "diabetes-basics", 2],
  [/symptom|sign|లక్షణ/i, "diabetes-symptoms", 3],
  [/cause|risk|why|కారణ|ప్రమాద/i, "diabetes-risk-factors", 3],
  [/treat|medicine|medication|therapy|manage|చికిత్స|మందు|మాత్ర/i, "diabetes-treatment", 3],
  [/prevent|avoid|reduce risk|delay|నివార/i, "prevent-type-2-diabetes", 3],
  // Cardiovascular
  [/blood pressure|hypertension|\bbp\b|రక్తపోటు|బీపీ/i, "high-blood-pressure", 3],
  [/heart attack|chest pain|cardiac|angina|coronary|arrhythmia|గుండెపోటు|ఛాతీ|ఛాతి/i, "heart-attack-warning-signs", 4],
  [/cholesterol|lipid|triglycer|కొలెస్ట్రాల్/i, "high-blood-pressure", 2],
  // Nephrology
  [/kidney|renal|nephro|nephrolog|creatinine|dialysis|కిడ్నీ|మూత్రపిండ/i, "kidney-disease", 3],
  // Pulmonology
  [/lung|pulmon|breath|respiratory|asthm|copd|pneumon|bronch|ఊపిరితిత్తుల|శ్వాస/i, "lung-disease", 3],
  // Cancer
  [/cancer|tumou?r|malign|oncol|కాన్సర్/i, "cancer-awareness", 3],
  // Thyroid
  [/thyroid|tsh|hypothyroid|hyperth|థైరాయిడ్/i, "diabetes-basics", 2],
  // General / lifestyle
  [/\bbmi\b|body mass|బీఎంఐ/i, "bmi-explained", 4],
  [/diet|food|eat|nutrition|meal|ఆహార|తిండి|పోషణ/i, "healthy-eating", 2],
  [/exercise|workout|activity|walk|fitness|వ్యాయామ|నడక/i, "physical-activity", 2],
  [/stress|sleep|anxiety|mental|depress|mood|ఒత్తిడి|నిద్ర|మానసిక|ఆందోళన/i, "stress-and-sleep", 3],
  [/lifestyle|healthy|habit|wellness|జీవనశైలి|ఆరోగ్యకర/i, "healthy-lifestyle", 1],
  [/fever|infection|flu|cold|virus|bacterial|జ్వరం|జలుబు/i, "healthy-lifestyle", 1],
  [/weight|obesity|overweight|fat|బరువు|ఊబకాయ/i, "bmi-explained", 2],
  [/vitamin|supplement|mineral|deficien|విటమిన్|పోషకాహార/i, "healthy-eating", 2],
  // FAQ
  [/risk (score|estimate|result)|prediction|model|అంచనా/i, "faq-risk-estimate", 2],
];

const FOLLOWUPS: Record<string, { en: string[]; te: string[] }> = {
  default: {
    en: ["How can I maintain a healthy lifestyle?", "What is BMI?", "What are common causes of high blood pressure?"],
    te: ["ఆరోగ్యకరమైన జీవనశైలిని ఎలా కొనసాగించాలి?", "BMI అంటే ఏమిటి?", "అధిక రక్తపోటుకు సాధారణ కారణాలు ఏమిటి?"],
  },
  diabetes: {
    en: ["What is the difference between Type 1 and Type 2 diabetes?", "How can Type 2 diabetes be prevented?", "What are common treatment options for diabetes?"],
    te: ["టైప్ 1, టైప్ 2 మధుమేహం మధ్య తేడా ఏమిటి?", "టైప్ 2 మధుమేహాన్ని ఎలా నివారించవచ్చు?", "మధుమేహానికి సాధారణ చికిత్సా మార్గాలు ఏమిటి?"],
  },
  heart: {
    en: ["What are the warning signs of a heart attack?", "How can I lower my blood pressure naturally?", "When should I see a doctor about blood pressure?"],
    te: ["గుండెపోటు హెచ్చరిక సంకేతాలు ఏమిటి?", "రక్తపోటును సహజంగా ఎలా తగ్గించుకోవచ్చు?", "రక్తపోటు గురించి ఎప్పుడు వైద్యులను కలవాలి?"],
  },
  kidney: {
    en: ["What are the early signs of kidney disease?", "How does diabetes affect the kidneys?", "What foods should I avoid with kidney disease?"],
    te: ["మూత్రపిండ వ్యాధి యొక్క ప్రారంభ సంకేతాలు ఏమిటి?", "మధుమేహం మూత్రపిండాలను ఎలా ప్రభావితం చేస్తుంది?", "మూత్రపిండ వ్యాధిలో ఏ ఆహారాలు నివారించాలి?"],
  },
  lung: {
    en: ["What are the symptoms of COPD?", "How does smoking affect lung health?", "What are common treatments for asthma?"],
    te: ["COPD లక్షణాలు ఏమిటి?", "ధూమపానం ఊపిరితిత్తులను ఎలా ప్రభావితం చేస్తుంది?", "అస్తమాకు సాధారణ చికిత్సలు ఏమిటి?"],
  },
  cancer: {
    en: ["What are common cancer warning signs?", "What lifestyle changes reduce cancer risk?", "What is the difference between benign and malignant tumours?"],
    te: ["సాధారణ క్యాన్సర్ హెచ్చరిక సంకేతాలు ఏమిటి?", "క్యాన్సర్ ప్రమాదాన్ని తగ్గించే జీవనశైలి మార్పులు ఏమిటి?", "నిరపాయమైన మరియు ప్రమాదకరమైన కణితుల మధ్య తేడా ఏమిటి?"],
  },
};

type Lang = "en" | "te";

function detectLang(text: string): Lang {
  const t = (text.match(TELUGU) ?? []).length;
  const letters = (text.match(/[A-Za-z\u0C00-\u0C7F]/g) ?? []).length || 1;
  return t / letters > 0.3 ? "te" : "en";
}

async function retrieve(message: string) {
  const scores = new Map<string, number>();
  for (const [re, slug, w] of CONCEPTS) if (re.test(message)) scores.set(slug, (scores.get(slug) ?? 0) + (w || 1.5));
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s]) => s);
  if (!ranked.length) return [];
  const all = await db.select().from(healthResources).where(eq(healthResources.published, true));
  return ranked.map((s) => all.find((r) => r.slug === s)).filter((r): r is NonNullable<typeof r> => Boolean(r));
}

async function callLlm(system: string, history: { role: string; content: string }[]) {
  const key = process.env.LLM_API_KEY ?? process.env.OPENAI_API_KEY;
  if (!key) return null;
  const base = (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.LLM_MODEL ?? "gpt-4o-mini",
      temperature: 0.3,
      max_tokens: 700,
      messages: [{ role: "system", content: system }, ...history],
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`LLM ${res.status}`);
  const json = await res.json();
  return (json.choices?.[0]?.message?.content as string | undefined) ?? null;
}

function systemPrompt(lang: Lang, kind: string, refs: string, patient: string) {
  return `You are HealthAI's expert health-education assistant — knowledgeable in all areas of medicine including cardiology, endocrinology, nephrology, pulmonology, oncology, neurology, mental health, nutrition, and general medicine${kind === "consultation" ? ". You are operating in the AI consultation room (an AI assistant, NOT a real doctor)" : ""}.
Reply language: ${lang === "te" ? "Telugu (తెలుగు script), simple everyday words" : "English, simple everyday words"}.
Style: short, clear, friendly; use short paragraphs or bullet points (use "- " bullets and **bold** only).
EXPERTISE: You can confidently discuss symptoms, causes, risk factors, prevention, treatment options, lifestyle changes, and general information for ANY disease or health condition — including but not limited to: diabetes, heart disease, hypertension, kidney disease, lung/respiratory disease, cancer, thyroid disorders, liver disease, neurological conditions, mental health, infections, nutrition, and obesity. You explain medical concepts clearly in simple language accessible to the general public.
SAFETY RULES (mandatory):
- Give general health education only. Explain symptoms and possible causes WITHOUT diagnosing the user.
- Explain evidence-based prevention and treatment OPTIONS in general terms. Never promise a cure.
- NEVER prescribe medicines, doses or personalised treatment plans. NEVER tell anyone to stop or change prescribed treatment.
- If the user describes possible emergency signs (chest pain, trouble breathing, stroke signs, severe bleeding, loss of consciousness, thoughts of self-harm), tell them to call emergency services immediately (India 108/112).
- Encourage consulting a qualified healthcare professional for personal concerns.
- Do not claim the HealthAI risk estimate confirms or rules out disease.
- For ANY health question you can answer from your medical knowledge — do so helpfully. Only decline if the question is completely outside health and medicine.
- If a question is completely outside health/medicine, politely decline and redirect to health topics.
End your answer with a line exactly "---FOLLOWUPS---" followed by 3 short follow-up questions in the reply language, one per line, no numbering.
${refs ? `\nTrusted reference notes (summarised from public health bodies; prefer these facts):\n${refs}\n` : ""}${patient ? `\nPatient context entered by the user (use only if relevant, do not diagnose):\n${patient}\n` : ""}`;
}

async function getSession(userId: string, kind: string) {
  const [s] = await db.select().from(chatSessions).where(and(eq(chatSessions.userId, userId), eq(chatSessions.kind, kind))).orderBy(desc(chatSessions.createdAt)).limit(1);
  if (s) return s;
  const [n] = await db.insert(chatSessions).values({ userId, kind, title: kind }).returning();
  return n;
}

const kindSchema = z.enum(["assistant", "consultation"]).default("assistant");

export const GET = handler(async (req) => {
  const me = await requireUser();
  const kind = kindSchema.parse(new URL(req.url).searchParams.get("kind") ?? undefined);
  const s = await getSession(me.id, kind);
  const messages = await db.select().from(chatMessages).where(eq(chatMessages.sessionId, s.id)).orderBy(asc(chatMessages.createdAt));
  return { sessionId: s.id, messages };
});

export const DELETE = handler(async (req) => {
  const me = await requireUser();
  const kind = kindSchema.parse(new URL(req.url).searchParams.get("kind") ?? undefined);
  await db.delete(chatSessions).where(and(eq(chatSessions.userId, me.id), eq(chatSessions.kind, kind)));
  return { ok: true };
});

export const POST = handler(async (req) => {
  const me = await requireUser();
  rateLimit(`chat:${me.id}`, 30, 5 * 60_000);
  await ensureSeed();
  const body = z
    .object({ message: z.string().trim().min(1).max(1500), mode: z.enum(["auto", "en", "te"]).default("auto"), kind: kindSchema })
    .parse(await readJson(req));
  const lang: Lang = body.mode === "auto" ? detectLang(body.message) : body.mode;
  const session = await getSession(me.id, body.kind);
  await db.insert(chatMessages).values({ sessionId: session.id, role: "user", content: body.message });
  await activity(me.id, "chat");

  const emergency = EMERGENCY.test(body.message);
  const refsRows = await retrieve(body.message);
  const sources = refsRows.map((r) => ({ title: lang === "te" ? r.titleTe : r.titleEn, url: r.sourceUrl, source: r.source, slug: r.slug }));
  const refs = refsRows.map((r) => `- ${r.titleEn} (${r.source}): ${r.bodyEn.replace(/\n/g, " ")}`).join("\n");

  let patient = "";
  if (body.kind === "consultation") {
    const [last] = await db
      .select({ a: assessments, r: predictionResults })
      .from(assessments)
      .innerJoin(predictionResults, eq(predictionResults.assessmentId, assessments.id))
      .where(eq(assessments.userId, me.id))
      .orderBy(desc(assessments.createdAt))
      .limit(1);
    const p = me.profile;
    patient = [
      p?.fullName ? `Name: ${p.fullName}` : "",
      p?.conditions ? `User-reported conditions: ${p.conditions}` : "",
      last ? `Latest HealthAI screening inputs: ${JSON.stringify(last.a.inputs)}; model risk category: ${last.r.riskCategory}` : "",
    ].filter(Boolean).join("\n");
  }

  const prior = await db.select().from(chatMessages).where(eq(chatMessages.sessionId, session.id)).orderBy(desc(chatMessages.createdAt)).limit(12);
  const history = prior.reverse().map((m) => ({ role: m.role, content: m.content }));

  let text: string | null = null;
  let mode: "llm" | "knowledge_base" = "llm";
  let llmError = false;
  try {
    text = await callLlm(systemPrompt(lang, body.kind, refs, patient), history);
  } catch (e) {
    console.error("[chat] LLM error", e);
    llmError = true;
  }

  let followUps: string[] = [];
  if (text) {
    const [answer, fu] = text.split("---FOLLOWUPS---");
    text = answer.trim();
    followUps = (fu ?? "").split("\n").map((s) => s.replace(/^[-*\d.\s]+/, "").trim()).filter(Boolean).slice(0, 3);
  } else {
    mode = "knowledge_base";
    const top = refsRows[0];
    if (top) {
      const body2 = lang === "te" ? top.bodyTe : top.bodyEn;
      const title = lang === "te" ? top.titleTe : top.titleEn;
      text = `**${title}**\n\n${lang === "te" ? top.summaryTe : top.summaryEn}\n\n${body2}`;
    } else {
      text =
        lang === "te"
          ? "మీ ప్రశ్నకు ఆసక్తికరమైన సమాచారం అందించడానికి నేను సిద్ధంగా ఉన్నాను! మధుమేహం, గుండె వ్యాధి, మూత్రపిండ వ్యాధి, శ్వాసకోశ సమస్యలు, క్యాన్సర్, అధిక రక్తపోటు, పోషణ, వ్యాయామం, మానసిక ఆరోగ్యం వంటి విషయాల గురించి అడగండి. మీ వైద్యులను సంప్రదించడం ఎల్లప్పుడూ ముఖ్యం."
          : "I'm here to help with any health question! Ask me about diabetes, heart disease, kidney health, respiratory conditions, cancer awareness, hypertension, nutrition, exercise, mental health, or any other medical topic. For personal health concerns, always consult a qualified healthcare professional.";
    }
  }

  // Determine follow-up topic
  const fuKey = /diabet|sugar|insulin|glucose|మధుమేహ|చక్కెర|షుగర్/i.test(body.message)
    ? "diabetes"
    : /heart|pressure|chest|coronary|cardiac|గుండె|రక్తపోటు|ఛాతీ/i.test(body.message)
    ? "heart"
    : /kidney|renal|creatinine|కిడ్నీ|మూత్రపిండ/i.test(body.message)
    ? "kidney"
    : /lung|breath|copd|asthm|pulmon|ఊపిరి|శ్వాస/i.test(body.message)
    ? "lung"
    : /cancer|tumou?r|oncol|కాన్సర్/i.test(body.message)
    ? "cancer"
    : "default";

  if (!followUps.length) followUps = (FOLLOWUPS[fuKey] ?? FOLLOWUPS.default)[lang];

  const finalText = `${emergency ? EMERGENCY_TEXT[lang] + "\n\n" : ""}${text}\n\n${DISCLAIMER[lang]}`;
  const [saved] = await db
    .insert(chatMessages)
    .values({ sessionId: session.id, role: "assistant", content: finalText, meta: { mode, emergency, followUps, sources, lang, llmError } })
    .returning();
  return { sessionId: session.id, message: saved };
});
