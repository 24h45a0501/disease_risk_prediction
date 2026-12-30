import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { healthResources, modelVersions } from "@/db/schema";
import { MODEL } from "@/ml/predict";

const REVIEWED = "2026-12-01";

type Seed = {
  slug: string; category: string; tags: string[]; source: string; sourceUrl: string;
  titleEn: string; titleTe: string; summaryEn: string; summaryTe: string; bodyEn: string; bodyTe: string;
};

const RESOURCES: Seed[] = [
  {
    slug: "diabetes-basics", category: "disease", tags: ["glucose", "bmi", "pedigree", "age"],
    source: "NIDDK (US National Institute of Diabetes and Digestive and Kidney Diseases)", sourceUrl: "https://www.niddk.nih.gov/health-information/diabetes/overview/what-is-diabetes",
    titleEn: "What is diabetes? Type 1, Type 2 and gestational", titleTe: "మధుమేహం అంటే ఏమిటి? టైప్ 1, టైప్ 2, గర్భధారణ మధుమేహం",
    summaryEn: "Diabetes is a condition in which blood sugar (glucose) stays higher than normal.", summaryTe: "మధుమేహంలో రక్తంలో చక్కెర (గ్లూకోజ్) సాధారణం కంటే ఎక్కువగా ఉంటుంది.",
    bodyEn: "Diabetes means there is too much glucose in the blood because the body does not make enough insulin or cannot use it well.\n- Type 1: the immune system damages insulin-producing cells. It usually needs insulin treatment from diagnosis and is not caused by lifestyle.\n- Type 2: the body becomes resistant to insulin and, over time, makes too little. It is the most common type and is influenced by genes, age, weight and activity level.\n- Gestational: high blood sugar first found during pregnancy; it often resolves after birth but raises later Type 2 risk.\nOnly a qualified healthcare professional can diagnose diabetes, using blood tests such as fasting glucose, HbA1c or an oral glucose tolerance test.",
    bodyTe: "శరీరం తగినంత ఇన్సులిన్ తయారు చేయకపోవడం లేదా దానిని సరిగ్గా ఉపయోగించుకోలేకపోవడం వల్ల రక్తంలో గ్లూకోజ్ ఎక్కువగా ఉండటమే మధుమేహం.\n- టైప్ 1: రోగనిరోధక వ్యవస్థ ఇన్సులిన్ తయారు చేసే కణాలను దెబ్బతీస్తుంది. సాధారణంగా మొదటినుంచే ఇన్సులిన్ చికిత్స అవసరం; ఇది జీవనశైలి వల్ల రాదు.\n- టైప్ 2: శరీరం ఇన్సులిన్‌కు నిరోధకత చూపుతుంది, కాలక్రమేణా ఇన్సులిన్ తగ్గుతుంది. ఇది అత్యంత సాధారణ రకం; జన్యువులు, వయస్సు, బరువు, శారీరక శ్రమ ప్రభావం చూపుతాయి.\n- గర్భధారణ మధుమేహం: గర్భంలో మొదటిసారి కనిపించే అధిక రక్త చక్కెర; ప్రసవం తర్వాత తగ్గవచ్చు కానీ భవిష్యత్తులో టైప్ 2 ప్రమాదాన్ని పెంచుతుంది.\nమధుమేహాన్ని నిర్ధారించగలిగేది అర్హత కలిగిన వైద్యులు మాత్రమే (ఫాస్టింగ్ గ్లూకోజ్, HbA1c, గ్లూకోజ్ టాలరెన్స్ పరీక్ష వంటి రక్త పరీక్షల ద్వారా).",
  },
  {
    slug: "diabetes-symptoms", category: "symptoms", tags: ["glucose"],
    source: "CDC (US Centers for Disease Control and Prevention)", sourceUrl: "https://www.cdc.gov/diabetes/signs-symptoms/index.html",
    titleEn: "Common symptoms of diabetes", titleTe: "మధుమేహం సాధారణ లక్షణాలు",
    summaryEn: "Many people have no symptoms early on, so screening matters.", summaryTe: "ప్రారంభంలో చాలా మందికి లక్షణాలు ఉండవు, కాబట్టి పరీక్షలు ముఖ్యం.",
    bodyEn: "Possible symptoms (they can also have other causes):\n- Increased thirst and frequent urination\n- Increased hunger and unexplained weight loss\n- Tiredness and blurred vision\n- Slow-healing cuts, frequent infections, tingling in hands or feet\nType 2 diabetes can develop silently for years. If you have these symptoms or risk factors, ask a healthcare professional about testing.\nSeek urgent care for vomiting, abdominal pain, fruity-smelling breath, fast breathing or confusion.",
    bodyTe: "సాధ్యమయ్యే లక్షణాలు (ఇవి ఇతర కారణాల వల్ల కూడా రావచ్చు):\n- ఎక్కువ దాహం, తరచూ మూత్ర విసర్జన\n- ఎక్కువ ఆకలి, కారణం లేకుండా బరువు తగ్గడం\n- అలసట, కంటి చూపు మసకబారడం\n- గాయాలు నెమ్మదిగా మానడం, తరచూ ఇన్ఫెక్షన్లు, చేతులు/కాళ్లలో తిమ్మిర్లు\nటైప్ 2 మధుమేహం సంవత్సరాల పాటు లక్షణాలు లేకుండా ఉండవచ్చు. ఈ లక్షణాలు లేదా ప్రమాద కారకాలు ఉంటే పరీక్ష గురించి వైద్యులను అడగండి.\nవాంతులు, కడుపు నొప్పి, పండు వాసనతో కూడిన శ్వాస, వేగమైన శ్వాస లేదా గందరగోళం ఉంటే వెంటనే అత్యవసర వైద్య సహాయం తీసుకోండి.",
  },
  {
    slug: "diabetes-risk-factors", category: "disease", tags: ["bmi", "age", "pedigree", "pregnancies", "glucose"],
    source: "NIDDK", sourceUrl: "https://www.niddk.nih.gov/health-information/diabetes/overview/risk-factors-type-2-diabetes",
    titleEn: "Causes and risk factors for Type 2 diabetes", titleTe: "టైప్ 2 మధుమేహం కారణాలు, ప్రమాద కారకాలు",
    summaryEn: "Age, family history, weight and inactivity all influence risk.", summaryTe: "వయస్సు, కుటుంబ చరిత్ర, బరువు, శారీరక శ్రమ లేకపోవడం ప్రమాదాన్ని ప్రభావితం చేస్తాయి.",
    bodyEn: "Known risk factors include:\n- Overweight or obesity, especially extra weight around the waist\n- A parent or sibling with diabetes\n- Age 35 or older\n- Low physical activity\n- High blood pressure or abnormal cholesterol\n- Gestational diabetes in a past pregnancy\nSome factors (age, genes) cannot be changed, but weight, activity and diet can reduce risk.",
    bodyTe: "తెలిసిన ప్రమాద కారకాలు:\n- అధిక బరువు లేదా ఊబకాయం, ముఖ్యంగా నడుము చుట్టూ కొవ్వు\n- తల్లిదండ్రులు లేదా తోబుట్టువులకు మధుమేహం ఉండటం\n- 35 ఏళ్లు లేదా అంతకంటే ఎక్కువ వయస్సు\n- శారీరక శ్రమ తక్కువగా ఉండటం\n- అధిక రక్తపోటు లేదా కొలెస్ట్రాల్ అసాధారణంగా ఉండటం\n- గతంలో గర్భధారణ మధుమేహం\nవయస్సు, జన్యువులను మార్చలేము; కానీ బరువు, శారీరక శ్రమ, ఆహారం ద్వారా ప్రమాదం తగ్గించవచ్చు.",
  },
  {
    slug: "diabetes-treatment", category: "disease", tags: ["glucose"],
    source: "NHS (UK National Health Service)", sourceUrl: "https://www.nhs.uk/conditions/type-2-diabetes/treatment/",
    titleEn: "General treatment options for diabetes", titleTe: "మధుమేహానికి సాధారణ చికిత్సా మార్గాలు",
    summaryEn: "Treatment is individual and is decided with your healthcare team.", summaryTe: "చికిత్స వ్యక్తిని బట్టి ఉంటుంది; మీ వైద్య బృందంతో కలిసి నిర్ణయిస్తారు.",
    bodyEn: "General information only — your doctor decides what is right for you.\n- Healthy eating, regular physical activity and weight management are the foundation for Type 2 diabetes.\n- Doctors may prescribe tablets or injectable medicines, including insulin; Type 1 diabetes always requires insulin.\n- Regular monitoring (home glucose checks, HbA1c, blood pressure, eye, foot and kidney checks) helps prevent complications.\n- Never start, change or stop a prescribed medicine without speaking to your doctor.\nDiabetes can be managed but there is no guaranteed cure.",
    bodyTe: "ఇది సాధారణ సమాచారం మాత్రమే — మీకు ఏది సరైనదో మీ వైద్యులు నిర్ణయిస్తారు.\n- టైప్ 2 మధుమేహానికి ఆరోగ్యకరమైన ఆహారం, క్రమం తప్పని వ్యాయామం, బరువు నియంత్రణ పునాది.\n- వైద్యులు మాత్రలు లేదా ఇంజెక్షన్ మందులు (ఇన్సులిన్‌తో సహా) సూచించవచ్చు; టైప్ 1కి ఎల్లప్పుడూ ఇన్సులిన్ అవసరం.\n- క్రమం తప్పని పర్యవేక్షణ (ఇంట్లో గ్లూకోజ్ పరీక్ష, HbA1c, రక్తపోటు, కళ్ళు, పాదాలు, మూత్రపిండాల పరీక్షలు) సమస్యలను నివారిస్తుంది.\n- వైద్యుడిని సంప్రదించకుండా సూచించిన మందును ప్రారంభించవద్దు, మార్చవద్దు, ఆపవద్దు.\nమధుమేహాన్ని నియంత్రించవచ్చు, కానీ ఖచ్చితమైన నివారణ హామీ లేదు.",
  },
  {
    slug: "high-blood-pressure", category: "disease", tags: ["bloodPressure", "bmi", "age"],
    source: "WHO (World Health Organization)", sourceUrl: "https://www.who.int/news-room/fact-sheets/detail/hypertension",
    titleEn: "High blood pressure: causes and prevention", titleTe: "అధిక రక్తపోటు: కారణాలు, నివారణ",
    summaryEn: "Often silent, high blood pressure raises the risk of heart attack and stroke.", summaryTe: "తరచూ లక్షణాలు లేకుండా ఉండే అధిక రక్తపోటు గుండెపోటు, పక్షవాతం ప్రమాదాన్ని పెంచుతుంది.",
    bodyEn: "Common contributors:\n- Too much salt and too little potassium in the diet\n- Overweight, low physical activity, alcohol and tobacco use\n- Chronic stress, poor sleep, older age and family history\n- Some kidney and hormonal conditions\nPrevention and control: reduce salt, eat more fruit and vegetables, stay active, maintain a healthy weight, avoid tobacco, limit alcohol and have your blood pressure checked regularly. A reading of 140/90 mmHg or above on repeated measurements should be reviewed by a healthcare professional.",
    bodyTe: "సాధారణ కారణాలు:\n- ఆహారంలో ఎక్కువ ఉప్పు, తక్కువ పొటాషియం\n- అధిక బరువు, శారీరక శ్రమ తక్కువ, మద్యం, పొగాకు వాడకం\n- దీర్ఘకాలిక ఒత్తిడి, సరైన నిద్ర లేకపోవడం, వయస్సు, కుటుంబ చరిత్ర\n- కొన్ని మూత్రపిండ, హార్మోన్ సమస్యలు\nనివారణ/నియంత్రణ: ఉప్పు తగ్గించండి, పండ్లు కూరగాయలు ఎక్కువగా తినండి, చురుకుగా ఉండండి, ఆరోగ్యకరమైన బరువు కాపాడుకోండి, పొగాకు మానండి, మద్యం పరిమితం చేయండి, క్రమం తప్పకుండా రక్తపోటు చూపించుకోండి. పదేపదే 140/90 mmHg లేదా అంతకంటే ఎక్కువ వస్తే వైద్యులను సంప్రదించండి.",
  },
  {
    slug: "heart-attack-warning-signs", category: "symptoms", tags: ["bloodPressure", "cholesterol"],
    source: "NHS", sourceUrl: "https://www.nhs.uk/conditions/heart-attack/symptoms/",
    titleEn: "Warning signs of a heart attack — act fast", titleTe: "గుండెపోటు హెచ్చరిక సంకేతాలు — వెంటనే స్పందించండి",
    summaryEn: "Chest pain or pressure with other symptoms is an emergency. Call emergency services.", summaryTe: "ఛాతీ నొప్పి/ఒత్తిడి ఇతర లక్షణాలతో ఉంటే అది అత్యవసరం. వెంటనే అత్యవసర సేవలకు కాల్ చేయండి.",
    bodyEn: "Call your local emergency number (108 or 112 in India) immediately if you or someone else has:\n- Chest pain, pressure, tightness or heaviness that may spread to the arm, neck, jaw or back\n- Shortness of breath, cold sweat, nausea or light-headedness\n- Unusual tiredness, especially in women, older adults and people with diabetes\nDo not drive yourself. Sit down and stay calm while waiting. Do not wait to see if symptoms go away.",
    bodyTe: "మీకు లేదా మరొకరికి ఈ లక్షణాలు ఉంటే వెంటనే అత్యవసర నంబర్‌కు (భారతదేశంలో 108 లేదా 112) కాల్ చేయండి:\n- ఛాతీలో నొప్పి, ఒత్తిడి, బిగుతు లేదా బరువు; చేయి, మెడ, దవడ లేదా వీపుకు వ్యాపించవచ్చు\n- ఊపిరి ఆడకపోవడం, చల్లని చెమటలు, వికారం, తలతిరగడం\n- అసాధారణ అలసట — ముఖ్యంగా మహిళలు, వృద్ధులు, మధుమేహం ఉన్నవారిలో\nమీరే వాహనం నడపకండి. సహాయం కోసం వేచి ఉన్నప్పుడు కూర్చుని ప్రశాంతంగా ఉండండి. లక్షణాలు తగ్గుతాయేమో అని వేచి చూడకండి.",
  },
  {
    slug: "bmi-explained", category: "lifestyle", tags: ["bmi"],
    source: "WHO", sourceUrl: "https://www.who.int/data/gho/data/themes/topics/topic-details/GHO/body-mass-index",
    titleEn: "What is BMI?", titleTe: "BMI అంటే ఏమిటి?",
    summaryEn: "Body Mass Index relates weight to height. It is a screening tool, not a diagnosis.", summaryTe: "బాడీ మాస్ ఇండెక్స్ ఎత్తుకు తగిన బరువును సూచిస్తుంది. ఇది స్క్రీనింగ్ సాధనం మాత్రమే.",
    bodyEn: "BMI = weight (kg) ÷ height (m)².\n- Below 18.5: underweight\n- 18.5 – 24.9: healthy range\n- 25 – 29.9: overweight\n- 30 or more: obesity\nBMI does not measure body fat directly and does not distinguish muscle from fat. Some South Asian guidance uses lower cut-offs (for example, 23 for overweight) because health risks can rise at lower BMI. Waist size and other measures also matter.",
    bodyTe: "BMI = బరువు (కిలోలు) ÷ ఎత్తు (మీటర్లు)².\n- 18.5 కంటే తక్కువ: తక్కువ బరువు\n- 18.5 – 24.9: ఆరోగ్యకరమైన పరిధి\n- 25 – 29.9: అధిక బరువు\n- 30 లేదా అంతకంటే ఎక్కువ: ఊబకాయం\nBMI శరీర కొవ్వును నేరుగా కొలవదు, కండరాలు–కొవ్వు మధ్య తేడా చూపదు. దక్షిణాసియా వారికి తక్కువ BMIలోనే ఆరోగ్య ప్రమాదాలు పెరగవచ్చు కాబట్టి కొన్ని మార్గదర్శకాలు తక్కువ పరిమితులు (అధిక బరువుకు 23) వాడతాయి. నడుము కొలత కూడా ముఖ్యం.",
  },
  {
    slug: "healthy-eating", category: "nutrition", tags: ["glucose", "bmi", "bloodPressure", "cholesterol"],
    source: "WHO", sourceUrl: "https://www.who.int/news-room/fact-sheets/detail/healthy-diet",
    titleEn: "Healthy eating basics", titleTe: "ఆరోగ్యకరమైన ఆహారం — ప్రాథమిక అంశాలు",
    summaryEn: "Vegetables, fruit, whole grains and pulses; less sugar, salt and unhealthy fat.", summaryTe: "కూరగాయలు, పండ్లు, తృణధాన్యాలు, పప్పులు; చక్కెర, ఉప్పు, అనారోగ్యకర కొవ్వు తక్కువగా.",
    bodyEn: "- Eat at least 400 g (5 portions) of vegetables and fruit daily.\n- Choose whole grains (millets, brown rice, whole wheat) and pulses instead of refined grains.\n- Limit free sugars (sweets, sugary drinks) to under 10% of energy; less than 5% gives extra benefit.\n- Keep salt under 5 g (about one teaspoon) per day.\n- Prefer unsaturated fats (nuts, seeds, vegetable oils) and avoid trans fats and deep-fried foods.\n- Drink water instead of sweetened drinks.",
    bodyTe: "- రోజుకు కనీసం 400 గ్రా. (5 భాగాలు) కూరగాయలు, పండ్లు తినండి.\n- శుద్ధి చేసిన ధాన్యాలకు బదులుగా తృణధాన్యాలు (చిరుధాన్యాలు, దంపుడు బియ్యం, గోధుమ), పప్పులు ఎంచుకోండి.\n- చక్కెర (స్వీట్లు, తీపి పానీయాలు) శక్తిలో 10% కంటే తక్కువగా ఉంచండి; 5% కంటే తక్కువైతే మరింత మేలు.\n- ఉప్పు రోజుకు 5 గ్రా. (సుమారు ఒక టీస్పూన్) లోపు ఉంచండి.\n- అసంతృప్త కొవ్వులు (గింజలు, విత్తనాలు, కూరగాయల నూనెలు) ఎంచుకోండి; ట్రాన్స్ ఫ్యాట్లు, డీప్ ఫ్రై ఆహారం నివారించండి.\n- తీపి పానీయాలకు బదులు నీరు తాగండి.",
  },
  {
    slug: "physical-activity", category: "exercise", tags: ["bmi", "glucose", "bloodPressure"],
    source: "WHO", sourceUrl: "https://www.who.int/news-room/fact-sheets/detail/physical-activity",
    titleEn: "How much physical activity do adults need?", titleTe: "పెద్దలకు ఎంత శారీరక శ్రమ అవసరం?",
    summaryEn: "At least 150 minutes of moderate activity per week plus muscle-strengthening.", summaryTe: "వారానికి కనీసం 150 నిమిషాల మధ్యస్థ వ్యాయామం, కండరాల బలపరిచే వ్యాయామాలు.",
    bodyEn: "- Adults (18–64): 150–300 minutes of moderate activity (e.g. brisk walking, cycling) or 75–150 minutes of vigorous activity per week.\n- Add muscle-strengthening activities on 2 or more days a week.\n- Break up long periods of sitting.\n- Start slowly if you are inactive and increase gradually. Speak with a healthcare professional before starting if you have a heart condition, chest pain, or other medical concerns.",
    bodyTe: "- పెద్దలు (18–64): వారానికి 150–300 నిమిషాల మధ్యస్థ వ్యాయామం (వేగంగా నడవడం, సైక్లింగ్) లేదా 75–150 నిమిషాల తీవ్ర వ్యాయామం.\n- వారానికి 2 లేదా అంతకంటే ఎక్కువ రోజులు కండరాల బలపరిచే వ్యాయామాలు చేర్చండి.\n- ఎక్కువసేపు కూర్చోవడాన్ని మధ్యలో విరామాలతో విడదీయండి.\n- వ్యాయామం చేయకపోతే నెమ్మదిగా మొదలుపెట్టి క్రమంగా పెంచండి. గుండె సమస్యలు, ఛాతీ నొప్పి లేదా ఇతర ఆరోగ్య సమస్యలు ఉంటే ప్రారంభించే ముందు వైద్యులను సంప్రదించండి.",
  },
  {
    slug: "stress-and-sleep", category: "mental", tags: ["bloodPressure"],
    source: "WHO", sourceUrl: "https://www.who.int/news-room/fact-sheets/detail/mental-health-strengthening-our-response",
    titleEn: "Mental wellness: stress and sleep", titleTe: "మానసిక ఆరోగ్యం: ఒత్తిడి, నిద్ర",
    summaryEn: "Sleep, connection and stress management support both mind and body.", summaryTe: "నిద్ర, సంబంధాలు, ఒత్తిడి నియంత్రణ మనస్సు, శరీరం రెండింటికీ మేలు చేస్తాయి.",
    bodyEn: "- Aim for 7–9 hours of sleep with regular sleep and wake times.\n- Practise relaxation: slow breathing, walking outdoors, yoga or meditation.\n- Stay connected with friends and family; talk about how you feel.\n- Limit alcohol and avoid tobacco.\nIf low mood, anxiety or hopelessness lasts more than two weeks or you think about harming yourself, contact a healthcare professional or a helpline straight away (India Tele-MANAS: 14416).",
    bodyTe: "- క్రమమైన నిద్ర–మేల్కొనే సమయాలతో రోజుకు 7–9 గంటలు నిద్రపోండి.\n- విశ్రాంతి సాధన: నెమ్మదిగా శ్వాస, బయట నడక, యోగా లేదా ధ్యానం.\n- స్నేహితులు, కుటుంబంతో కలిసి ఉండండి; మీ భావాల గురించి మాట్లాడండి.\n- మద్యం పరిమితం చేయండి, పొగాకు మానండి.\nదిగులు, ఆందోళన లేదా నిరాశ రెండు వారాల కంటే ఎక్కువ ఉంటే లేదా మిమ్మల్ని మీరు హాని చేసుకోవాలనే ఆలోచన వస్తే వెంటనే వైద్యులను లేదా హెల్ప్‌లైన్‌ను సంప్రదించండి (భారతదేశం Tele-MANAS: 14416).",
  },
  {
    slug: "prevent-type-2-diabetes", category: "prevention", tags: ["glucose", "bmi", "age"],
    source: "CDC", sourceUrl: "https://www.cdc.gov/diabetes/prevention/index.html",
    titleEn: "Preventing or delaying Type 2 diabetes", titleTe: "టైప్ 2 మధుమేహాన్ని నివారించడం / ఆలస్యం చేయడం",
    summaryEn: "Modest weight loss and regular activity can substantially lower risk.", summaryTe: "కొద్దిగా బరువు తగ్గడం, క్రమమైన వ్యాయామం వల్ల ప్రమాదం గణనీయంగా తగ్గుతుంది.",
    bodyEn: "Lifestyle programmes (for example the Diabetes Prevention Program) showed that losing 5–7% of body weight and doing about 150 minutes of activity a week reduced the risk of developing Type 2 diabetes by around 58% in people with prediabetes.\n- Choose water, vegetables, whole grains and pulses.\n- Move every day; walk after meals.\n- Do not smoke.\n- Get blood sugar checked if you have risk factors.",
    bodyTe: "జీవనశైలి కార్యక్రమాల్లో (ఉదా. డయాబెటిస్ ప్రివెన్షన్ ప్రోగ్రామ్) శరీర బరువులో 5–7% తగ్గించి, వారానికి సుమారు 150 నిమిషాలు వ్యాయామం చేసినవారిలో ప్రీడయాబెటిస్ ఉన్నవారికి టైప్ 2 మధుమేహం ప్రమాదం సుమారు 58% తగ్గింది.\n- నీరు, కూరగాయలు, తృణధాన్యాలు, పప్పులు ఎంచుకోండి.\n- ప్రతిరోజూ కదలండి; భోజనం తర్వాత నడవండి.\n- పొగతాగవద్దు.\n- ప్రమాద కారకాలు ఉంటే రక్తంలో చక్కెర పరీక్ష చేయించుకోండి.",
  },
  {
    slug: "healthy-lifestyle", category: "lifestyle", tags: ["bmi", "bloodPressure", "glucose"],
    source: "WHO", sourceUrl: "https://www.who.int/health-topics/noncommunicable-diseases",
    titleEn: "Building a healthy lifestyle", titleTe: "ఆరోగ్యకరమైన జీవనశైలి నిర్మించుకోవడం",
    summaryEn: "Small, consistent habits protect against chronic disease.", summaryTe: "చిన్న, నిరంతర అలవాట్లు దీర్ఘకాలిక వ్యాధుల నుంచి రక్షిస్తాయి.",
    bodyEn: "- Balanced diet, regular activity and a healthy weight\n- No tobacco; limited alcohol\n- 7–9 hours of sleep and stress management\n- Regular check-ups: blood pressure, blood sugar, cholesterol and weight\n- Keep vaccinations up to date\nSet one small goal at a time (for example, a 20-minute walk after dinner) and build from there.",
    bodyTe: "- సమతుల ఆహారం, క్రమమైన వ్యాయామం, ఆరోగ్యకరమైన బరువు\n- పొగాకు వద్దు; మద్యం పరిమితం\n- 7–9 గంటల నిద్ర, ఒత్తిడి నియంత్రణ\n- క్రమమైన పరీక్షలు: రక్తపోటు, రక్తంలో చక్కెర, కొలెస్ట్రాల్, బరువు\n- టీకాలు సమయానికి వేయించుకోండి\nఒక్కసారికి ఒక చిన్న లక్ష్యం పెట్టుకోండి (ఉదా. రాత్రి భోజనం తర్వాత 20 నిమిషాల నడక), తర్వాత క్రమంగా పెంచండి.",
  },
  {
    slug: "faq-risk-estimate", category: "faq", tags: [],
    source: "HealthAI model documentation", sourceUrl: "https://archive.ics.uci.edu/",
    titleEn: "FAQ: What does my risk estimate mean?", titleTe: "తరచుగా అడిగే ప్రశ్న: నా ప్రమాద అంచనా అంటే ఏమిటి?",
    summaryEn: "The estimate is a statistical screening aid, not a diagnosis.", summaryTe: "ఈ అంచనా గణాంక స్క్రీనింగ్ సహాయం మాత్రమే, నిర్ధారణ కాదు.",
    bodyEn: "- The model compares your entered values with patterns learned from 768 records of a research dataset (Pima Indians Diabetes Database).\n- A 'High' category means your values resemble people who were more often diagnosed with diabetes in that dataset. It does NOT mean you have diabetes.\n- A 'Low' category does not guarantee you will not develop diabetes.\n- The dataset covers women of one population, so the estimate may be less accurate for other groups.\n- Only a healthcare professional can diagnose diabetes. Share your report with them.",
    bodyTe: "- మీరు నమోదు చేసిన విలువలను, పరిశోధన డేటాసెట్ (Pima Indians Diabetes Database) లోని 768 రికార్డుల నుంచి నేర్చుకున్న నమూనాలతో మోడల్ పోలుస్తుంది.\n- 'అధికం' అంటే మీ విలువలు ఆ డేటాసెట్‌లో మధుమేహం నిర్ధారణ అయిన వారికి దగ్గరగా ఉన్నాయని అర్థం. మీకు మధుమేహం ఉందని కాదు.\n- 'తక్కువ' అంటే మీకు భవిష్యత్తులో మధుమేహం రాదని హామీ కాదు.\n- డేటాసెట్ ఒకే జనాభాలోని మహిళలకు సంబంధించినది, కాబట్టి ఇతర వర్గాలకు అంచనా తక్కువ ఖచ్చితంగా ఉండవచ్చు.\n- మధుమేహాన్ని వైద్యులు మాత్రమే నిర్ధారించగలరు. మీ నివేదికను వారితో పంచుకోండి.",
  },
];

let seeded: Promise<void> | null = null;

export function ensureSeed() {
  if (!seeded) {
    seeded = (async () => {
      const [{ n }] = await db.select({ n: count() }).from(healthResources);
      if (n === 0) {
        await db.insert(healthResources).values(RESOURCES.map((r) => ({ ...r, reviewedOn: REVIEWED })));
      }
      const existing = await db.select().from(modelVersions).where(eq(modelVersions.version, MODEL.version));
      if (existing.length === 0) {
        await db.insert(modelVersions).values({
          name: "HealthAI Diabetes Risk",
          version: MODEL.version,
          algorithm: MODEL.chosen,
          disease: MODEL.disease,
          dataset: MODEL.dataset,
          metrics: { test: MODEL.test, thresholds: MODEL.thresholds, categoryValidation: MODEL.categoryValidation, calibrator: MODEL.calibrator },
          comparison: MODEL.comparison,
          isActive: true,
          trainedAt: new Date(MODEL.trainedAt),
        });
      }
    })().catch((e) => {
      seeded = null;
      throw e;
    });
  }
  return seeded;
}
