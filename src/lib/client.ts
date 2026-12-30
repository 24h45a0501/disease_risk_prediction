"use client";
import { useCallback, useEffect, useState } from "react";
import type { TF } from "@/lib/useT";

export class ClientApiError extends Error {
  constructor(public status: number, public code: string, public fields?: Record<string, string>) {
    super(code);
  }
}

export async function api<T = unknown>(url: string, init?: { method?: string; body?: unknown; timeoutMs?: number }): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init?.timeoutMs ?? 20000);
  let res: Response;
  try {
    res = await fetch(url, {
      method: init?.method ?? (init?.body ? "POST" : "GET"),
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    throw new ClientApiError(0, e instanceof DOMException && e.name === "AbortError" ? "timeout" : "network");
  } finally {
    clearTimeout(timer);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ClientApiError(res.status, json.error ?? "server_error", json.fields);
  return json as T;
}

/** Translate an API/validation error code into the active language. */
export function errText(t: TF, code: string | undefined, params?: Record<string, unknown>) {
  const key = `errors.${code ?? "server_error"}`;
  const out = t(key, params);
  return out === key ? t("errors.server_error") : out;
}

export function fieldErrors(t: TF, e: unknown): Record<string, string> {
  if (e instanceof ClientApiError && e.fields) {
    return Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, errText(t, v)]));
  }
  return {};
}

export function useFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ClientApiError | null>(null);
  const [loading, setLoading] = useState(Boolean(url));
  const load = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    try {
      setData(await api<T>(url));
      setError(null);
    } catch (e) {
      setError(e as ClientApiError);
    } finally {
      setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  return { data, error, loading, reload: load, setData };
}

export type Me = {
  user: { id: string; email: string; role: string; emailVerified: boolean };
  profile: {
    fullName: string; dateOfBirth: string | null; gender: string | null; language: string; phone: string | null; heightCm: number | null;
    weightKg: number | null; conditions: string | null; emergencyContact: string | null; avatarUrl: string | null; consentAcceptedAt: string | null;
  };
  prefs: {
    largeText: boolean; highContrast: boolean; notifyAssessment: boolean; notifyFollowup: boolean; notifyEducation: boolean; notifyProfile: boolean;
    reminderIntervalDays: number; allowUsageAnalytics: boolean;
  };
  unread: number;
  emailConfigured: boolean;
};

export type AssessmentItem = {
  id: string;
  createdAt: string;
  disease?: string;
  inputs: Record<string, number | string | undefined>;
  modelVersion: string;
  result: {
    probability: number; riskCategory: "low" | "moderate" | "high"; predictedLabel: number; modelName: string;
    contributions: { key: string; value: number | null; contribution: number }[]; imputedFields: string[];
  };
};

export function ageFromDob(dob: string | null | undefined) {
  if (!dob) return null;
  return Math.floor((Date.now() - new Date(dob).getTime()) / 31557600000);
}

export function fmtDate(iso: string | Date, lang: string, withTime = false) {
  return new Date(iso).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", {
    day: "numeric", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}
