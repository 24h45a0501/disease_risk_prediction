import en from "./en";
import te from "./te";
import type { TF } from "@/lib/useT";

const dicts = { en, te } as Record<string, unknown>;

function lookup(dict: unknown, key: string): string | undefined {
  let cur: unknown = dict;
  for (const part of key.split(".")) {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) cur = (cur as Record<string, unknown>)[part];
    else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}

/** Translator bound to one language, independent of the UI language (used for reports in English or Telugu). */
export function makeT(lang: "en" | "te"): TF {
  return (key, opts) => {
    const raw = lookup(dicts[lang], key) ?? lookup(dicts.en, key) ?? key;
    return raw.replace(/\{\{(\w+)\}\}/g, (_, k) => String(opts?.[k] ?? ""));
  };
}
