import Landing from "@/components/Landing";
import { getSessionUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getSessionUser();
  return <Landing authed={Boolean(user)} />;
}
