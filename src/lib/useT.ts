"use client";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

export type TF = (key: string, opts?: Record<string, unknown>) => string;

/** String-typed translation hook used across the app. */
export function useT(): TF {
  const { t, i18n } = useTranslation();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useCallback((key: string, opts?: Record<string, unknown>) => String(t(key as never, opts as never)), [t, i18n.language]);
}
