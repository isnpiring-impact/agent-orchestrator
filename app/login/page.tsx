import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { sessionUser } from "@/lib/auth";
import { supabaseEnv } from "@/lib/env";
import LoginButton from "@/components/LoginButton";
import "./login.css";

export const metadata: Metadata = { title: "Sign in · Agent Orchestra" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await sessionUser();
  if (user) redirect("/dashboard");
  const { error } = await searchParams;
  const { url, anon } = supabaseEnv();

  return (
    <main className="login-page">
      <div className="login-card">
        <a className="brand" href="/">Agent <span>Orchestra</span></a>
        <h1>Sign in or create your account</h1>
        <p>One button does both. Your agents, tasks and key stay private to your account.</p>
        {url && anon ? (
          <LoginButton url={url} anon={anon} />
        ) : (
          <div className="note">Sign-in is not configured on this server yet. The server needs the Supabase URL and anon key set.</div>
        )}
        {error && <p className="err" role="alert">Sign-in did not finish. Please try again.</p>}
        <p className="fine">By continuing you agree this is a demo build. <a href="/">Back to home</a></p>
      </div>
    </main>
  );
}
