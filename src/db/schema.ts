import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** Credentials + role. Passwords are stored only as scrypt hashes. */
export const users = pgTable("users", {
  id: id(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 16 }).notNull().default("user"), // user | doctor | admin
  status: varchar("status", { length: 16 }).notNull().default("active"), // active | suspended
  emailVerified: boolean("email_verified").notNull().default(false),
  createdAt: createdAt(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  dateOfBirth: varchar("date_of_birth", { length: 10 }),
  gender: varchar("gender", { length: 16 }),
  language: varchar("language", { length: 4 }).notNull().default("en"),
  phone: varchar("phone", { length: 32 }),
  heightCm: doublePrecision("height_cm"),
  weightKg: doublePrecision("weight_kg"),
  conditions: text("conditions"), // user-entered smart health profile summary
  emergencyContact: varchar("emergency_contact", { length: 160 }),
  avatarUrl: text("avatar_url"), // small data URL
  consentAcceptedAt: timestamp("consent_accepted_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const authTokens = pgTable("auth_tokens", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 16 }).notNull(), // verify | reset
  tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const userPreferences = pgTable("user_preferences", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  largeText: boolean("large_text").notNull().default(false),
  highContrast: boolean("high_contrast").notNull().default(false),
  notifyAssessment: boolean("notify_assessment").notNull().default(true),
  notifyFollowup: boolean("notify_followup").notNull().default(true),
  notifyEducation: boolean("notify_education").notNull().default(true),
  notifyProfile: boolean("notify_profile").notNull().default(true),
  reminderIntervalDays: integer("reminder_interval_days").notNull().default(90),
  allowUsageAnalytics: boolean("allow_usage_analytics").notNull().default(true),
});

export const modelVersions = pgTable("model_versions", {
  id: id(),
  name: varchar("name", { length: 80 }).notNull(),
  version: varchar("version", { length: 40 }).notNull().unique(),
  algorithm: varchar("algorithm", { length: 60 }).notNull(),
  disease: varchar("disease", { length: 40 }).notNull(),
  dataset: jsonb("dataset").notNull(),
  metrics: jsonb("metrics").notNull(),
  comparison: jsonb("comparison").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  trainedAt: timestamp("trained_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const assessments = pgTable(
  "assessments",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    disease: varchar("disease", { length: 40 }).notNull().default("diabetes"),
    inputs: jsonb("inputs").notNull(),
    modelVersion: varchar("model_version", { length: 40 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("assessments_user_created_idx").on(t.userId, t.createdAt)],
);

export const predictionResults = pgTable("prediction_results", {
  id: id(),
  assessmentId: uuid("assessment_id").notNull().unique().references(() => assessments.id, { onDelete: "cascade" }),
  probability: doublePrecision("probability").notNull(), // calibrated
  rawScore: doublePrecision("raw_score").notNull(),
  predictedLabel: integer("predicted_label").notNull(),
  riskCategory: varchar("risk_category", { length: 16 }).notNull(), // low | moderate | high
  modelName: varchar("model_name", { length: 80 }).notNull(),
  contributions: jsonb("contributions").notNull(),
  imputedFields: jsonb("imputed_fields").notNull(),
  createdAt: createdAt(),
});

export const chatSessions = pgTable(
  "chat_sessions",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 16 }).notNull().default("assistant"), // assistant | consultation
    title: varchar("title", { length: 160 }),
    createdAt: createdAt(),
  },
  (t) => [index("chat_sessions_user_kind_idx").on(t.userId, t.kind)],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: id(),
    sessionId: uuid("session_id").notNull().references(() => chatSessions.id, { onDelete: "cascade" }),
    role: varchar("role", { length: 12 }).notNull(), // user | assistant
    content: text("content").notNull(),
    meta: jsonb("meta"),
    createdAt: createdAt(),
  },
  (t) => [index("chat_messages_session_created_idx").on(t.sessionId, t.createdAt)],
);

export const healthResources = pgTable("health_resources", {
  id: id(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  category: varchar("category", { length: 40 }).notNull(),
  titleEn: text("title_en").notNull(),
  titleTe: text("title_te").notNull(),
  summaryEn: text("summary_en").notNull(),
  summaryTe: text("summary_te").notNull(),
  bodyEn: text("body_en").notNull(),
  bodyTe: text("body_te").notNull(),
  tags: jsonb("tags").notNull().default([]),
  source: varchar("source", { length: 160 }).notNull(),
  sourceUrl: text("source_url").notNull(),
  reviewedOn: varchar("reviewed_on", { length: 10 }).notNull(),
  published: boolean("published").notNull().default(true),
  createdAt: createdAt(),
});

export const bookmarks = pgTable(
  "bookmarks",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    resourceId: uuid("resource_id").notNull().references(() => healthResources.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.resourceId] })],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 32 }).notNull(), // welcome | assessment_done | assessment_reminder | profile | education | safety
    level: varchar("level", { length: 12 }).notNull().default("info"), // info | caution | safety
    essential: boolean("essential").notNull().default(false),
    data: jsonb("data"),
    read: boolean("read").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_read_created_idx").on(t.userId, t.read, t.createdAt)],
);

export const reminders = pgTable(
  "reminders",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 160 }).notNull(),
    kind: varchar("kind", { length: 24 }).notNull().default("custom"), // assessment | followup | custom
    dueOn: varchar("due_on", { length: 10 }).notNull(),
    done: boolean("done").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("reminders_user_done_due_idx").on(t.userId, t.done, t.dueOn)],
);

export const consultationNotes = pgTable("consultation_notes", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  createdAt: createdAt(),
});

export const appointmentRequests = pgTable("appointment_requests", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  preferredDate: varchar("preferred_date", { length: 10 }).notNull(),
  mode: varchar("mode", { length: 16 }).notNull().default("video"), // video | in_person | phone
  reason: text("reason").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("requested"),
  createdAt: createdAt(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorId: uuid("actor_id"),
    actorEmail: varchar("actor_email", { length: 255 }),
    action: varchar("action", { length: 60 }).notNull(),
    targetType: varchar("target_type", { length: 40 }),
    targetId: varchar("target_id", { length: 80 }),
    meta: jsonb("meta"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt), index("audit_logs_action_idx").on(t.action)],
);

export const activityEvents = pgTable(
  "activity_events",
  {
    id: id(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 40 }).notNull(), // login | assessment | chat | report | ...
    createdAt: createdAt(),
  },
  (t) => [index("activity_events_user_created_idx").on(t.userId, t.createdAt)],
);
