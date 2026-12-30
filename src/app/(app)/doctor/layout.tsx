import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

// Clinician console: only doctors and administrators may enter.
export default async function DoctorLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "doctor" && user.role !== "admin") redirect("/dashboard");
  return <>{children}</>;
}
