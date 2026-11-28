import { redirect } from "next/navigation";
import { sessionUser } from "@/lib/auth";
import Dashboard from "@/components/Dashboard";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await sessionUser();
  if (!user) redirect("/login");
  return <Dashboard email={user.email} />;
}
