import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import Providers from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "HealthAI – Predict Smarter. Understand Better. Live Healthier.",
  description: "Machine-learning disease-risk awareness, a bilingual AI health assistant, 3D health visuals and health education.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const lang = jar.get("lang")?.value === "te" ? "te" : "en";
  const a = jar.get("a11y")?.value ?? "";
  const a11y = { large: a.includes("L"), contrast: a.includes("C") };
  return (
    <html lang={lang} className={`${a11y.large ? "a11y-large" : ""} ${a11y.contrast ? "a11y-contrast" : ""}`}>
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+Telugu:wght@400;500;600;700&display=swap" />
      </head>
      <body>
        <Providers initialLang={lang} initialA11y={a11y}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
