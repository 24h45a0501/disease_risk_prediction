# HealthAI – Predict Smarter. Understand Better. Live Healthier.

Machine-learning-based disease-risk awareness platform (Batch 11: K. Santhosh Vardhan, I. Harshini, K. Shailaja, V. Mounika).
Bilingual (English / తెలుగు) Next.js application with a trained diabetes-risk model, AI health assistant, 3D body, consultation room,
health-education hub, analytics, PDF reports and an admin console.

## Honest scope notes (read first)

| Requested | What is implemented here |
|---|---|
| React + FastAPI + Supabase | **Next.js 16 (React 19, TypeScript) full-stack** with REST route handlers, **PostgreSQL + Drizzle ORM**, and **custom authentication** (scrypt password hashes, signed httpOnly JWT cookie sessions, DB-checked on every request). The platform this project runs on provides Next.js + Postgres, so FastAPI/Supabase were replaced by equivalent components. Supabase Storage → small avatar images stored as data URLs. |
| scikit-learn | Python/scikit-learn was not available in the build sandbox. The four algorithms (Logistic Regression, Decision Tree, Random Forest, linear SVM) are implemented in TypeScript (`src/ml/core.ts`) and trained/evaluated by `ml/train.ts`. The **same preprocessing and model code** is used for training and prediction. |
| One disease, one dataset | **Type 2 diabetes risk**, **Pima Indians Diabetes Database** (768 women, UCI/NIDDK; `data/pima.csv`). Only this disease is offered. |
| Real LLM | Any OpenAI-compatible API via `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` (server-side). **No key was configured in the build environment, so the assistant currently answers from the curated, sourced knowledge base and labels each answer "knowledge base" vs "AI-generated".** Set the key to enable the LLM. Emergency detection and safety rules apply in both modes. |
| SMTP emails | Implemented with nodemailer. Without `SMTP_*` no mail is sent (the server logs it). With `ALLOW_DEV_EMAIL_LINKS=true` (dev only) links are returned in the API response. With SMTP configured, login requires a verified email. **Delivery of real emails has not been tested** (no SMTP account available). |
| Real doctors / video | Not faked. The consultation room is an AI assistant (clearly labelled). Appointment requests are stored only; no scheduling/video provider is connected. |
| Admin UI language | Admin console is English-only (staff area). All user-facing pages are bilingual. |

## ML pipeline (`npx tsx ml/train.ts`)
1. Zeros in glucose / blood pressure / BMI are treated as missing. Skin thickness and insulin are excluded (≈30 % / ≈49 % missing). Features: age, pregnancies, plasma glucose (2-h OGTT), diastolic BP, BMI, diabetes pedigree function (optional → median imputation, flagged to the user).
2. Stratified 80/20 train / hold-out test split; **5-fold stratified CV** on the training split (preprocessing fitted inside each fold).
3. Best model chosen by **mean validation ROC-AUC** (not training accuracy). Results (CV AUC): Logistic Regression 0.836, linear SVM 0.835, Random Forest 0.826, Decision Tree 0.765 → **Logistic Regression** selected.
4. Platt calibration on out-of-fold scores; risk thresholds (Low < 22 %, High ≥ 46 %) derived from out-of-fold predictions (NPV ≥ 0.90 for Low, PPV ≥ 0.70 for High). Observed positive rates: Low 9 %, Moderate 37 %, High 71 %.
5. Hold-out test: ROC-AUC 0.86, accuracy 0.77, precision 0.71, recall 0.56 (n = 154).
6. Output `src/ml/model.json` (pipeline + calibrator + metrics) loaded by the API. Explanations = occlusion (replace one input by the training median, measure log-odds change; exact for logistic regression).

**Limitations:** single small population, glucose must be a 2-hour OGTT value, results are a screening aid, never a diagnosis.

## Run locally
```bash
npm install
cp .env.example .env        # edit values
npx drizzle-kit push        # create tables (uses drizzle.config.json)
npx tsx ml/train.ts         # optional: retrain model
npm run build && npm start  # or: npm run dev
```
Register the account whose email equals `ADMIN_EMAIL` to get administrator access (`/admin`).
Health-education content and the model version are seeded automatically on first use.

## Demo accounts
All three are created idempotently by `npx tsx src/db/seed.ts`, and the login page has one-click autofill buttons for each:
- **User** — `demo@healthai.local` / `Demo1234`. Has 3 saved assessments whose predictions were produced by the trained
  model for realistic inputs (6% Low, 16% Low, 37% Moderate), so the dashboard, charts, reports and PDF export can be
  explored immediately, plus one appointment request visible in the doctor console.
- **Doctor** — `doctor@healthai.local` / `Doctor1234`. Lands on `/doctor`: patient list with latest screening category and
  probability, per-patient screening history with entered values, and appointment-request status updates (audit-logged).
- **Admin** — `admin@healthai.local` / `Admin1234`. Lands on `/admin`: aggregate overview, user management (suspend/activate,
  promote to doctor or admin), model documentation and audit logs.

## Database
PostgreSQL via Drizzle ORM (`src/db/schema.ts`, 17 tables). Indexes cover the hot query paths
(`assessments(user_id, created_at)`, `notifications(user_id, read, created_at)`, `chat_messages(session_id, created_at)`,
`reminders(user_id, done, due_on)`, `activity_events(user_id, created_at)`, `audit_logs(created_at, action)`, ...).
Apply schema changes with `npx drizzle-kit push`; seed with `npx tsx src/db/seed.ts`.

## Login notes
- Requests have a 20 s client-side timeout, so the button can never spin forever.
- After a successful login the app verifies the session (`/api/me`) and then does a hard navigation to `/dashboard`,
  which guarantees the fresh session cookie is sent (client-side `router.push` can silently fail in iframe/preview contexts).
- The session cookie is `SameSite=None; Secure` when served over HTTPS (so it is not blocked as a third-party cookie
  inside an iframe), and `SameSite=Lax` over plain HTTP for local development.

## Main routes
Public: `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/privacy`, `/terms`, `/contact`.
Protected (server-side redirect): `/dashboard /assessment /reports /reports/[id] /analytics /body /assistant /consultation /learn /notifications /settings /emergency`; admin-only: `/admin`.

## REST API (JSON; errors are `{ "error": code, "fields"?: {...} }`)
| Endpoint | Purpose |
|---|---|
| `POST /api/auth/{register,login,logout,verify,resend,forgot,reset,change-password}` | Authentication |
| `GET/PATCH/DELETE /api/me`, `GET /api/me/export` | Profile, preferences, account deletion, data export |
| `GET/POST /api/assessments`, `GET/DELETE /api/assessments/[id]` | Validate → preprocess → predict → save; history |
| `POST/GET/DELETE /api/chat` | Assistant & consultation chat (`kind=assistant|consultation`) |
| `GET /api/resources`, `POST /api/resources/bookmark` | Education hub, bookmarks, personalised picks |
| `GET/PATCH/DELETE /api/notifications`, `GET/POST/PATCH/DELETE /api/reminders` | Notifications & reminders |
| `GET/POST/DELETE /api/consultation` | Notes and appointment requests |
| `GET/POST /api/admin/{overview,users,models,resources,logs}` | Admin only; mutations are audit-logged |
| `GET /api/health` | Health check |

Every user-data query is filtered by the signed-in user's id; other users' records return 404.

## Testing performed
Manual/API tests run against the production build: registration validation, verify/resend/forgot/reset flows (dev-link mode), login/logout, protected-route redirects, 401/403 handling, clinical-input validation, trained-model predictions, history save/delete, cross-user isolation (404), suspension, admin audit logs, chat (knowledge-base mode, Telugu detection, emergency flag), data export, PDF download (English & Telugu) and browser rendering of all pages with no console errors (headless Chromium).
**Not verified:** real SMTP delivery, LLM responses (no key), real microphone/speech APIs (browser dependent), mobile device testing beyond responsive layout.

## Deployment
Any Node 20+ host with PostgreSQL: set the env vars above (`AUTH_SECRET`, `COOKIE_SECURE=true`, SMTP, LLM, `APP_URL`), run `npx drizzle-kit push`, `npm run build`, `npm start`. Keep `ALLOW_DEV_EMAIL_LINKS=false` in production.
