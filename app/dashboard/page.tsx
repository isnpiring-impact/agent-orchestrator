import { cookies } from "next/headers";
import { COOKIE, sessionValue } from "@/lib/auth";
import { storageMode } from "@/lib/db";
import Dashboard from "@/components/Dashboard";
import Login from "@/components/Login";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const pw = process.env.DASHBOARD_PASSWORD;
  const jar = await cookies();
  const authed = pw ? jar.get(COOKIE)?.value === sessionValue() : process.env.NODE_ENV !== "production";
  return authed ? <Dashboard storage={storageMode} lock={!!pw} /> : <Login />;
}
