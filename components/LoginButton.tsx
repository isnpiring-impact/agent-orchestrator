"use client";
import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

export default function LoginButton({ url, anon }: { url: string; anon: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function go() {
    setBusy(true);
    setErr("");
    const supa = createBrowserClient(url, anon);
    const { error } = await supa.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback` } });
    if (error) { setErr(error.message); setBusy(false); }
  }

  return (
    <>
      <button className="btn primary big google" onClick={go} disabled={busy}>
        <span className="g" aria-hidden="true">G</span>
        {busy ? "Opening Google…" : "Continue with Google"}
      </button>
      {err && <p className="err" role="alert">{err}</p>}
    </>
  );
}
