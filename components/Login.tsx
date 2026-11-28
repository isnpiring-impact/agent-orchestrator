"use client";
import { useState } from "react";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) location.reload();
    else {
      setErr("Wrong password.");
      setBusy(false);
    }
  }

  return (
    <div className="wrap">
      <form className="card login" onSubmit={submit}>
        <div className="brand">Agent <span>Orchestra</span></div>
        <p className="muted">Enter the shared password to open the dashboard.</p>
        <label htmlFor="pw">Password</label>
        <input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        {err && <div className="err">{err}</div>}
        <p><button className="btn primary" disabled={busy || !pw}>Enter</button></p>
      </form>
    </div>
  );
}
