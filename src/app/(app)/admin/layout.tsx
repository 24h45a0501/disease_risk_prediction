import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

// Administrator-only area: non-admins are redirected before rendering.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/dashboard");
  return <>{children}</>;
}
