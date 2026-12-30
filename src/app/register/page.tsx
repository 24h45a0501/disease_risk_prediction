import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/AuthForms";
import { getSessionUser } from "@/lib/auth";

export default async function Page() {
  if (await getSessionUser()) redirect("/dashboard");
  return <RegisterForm />;
}
