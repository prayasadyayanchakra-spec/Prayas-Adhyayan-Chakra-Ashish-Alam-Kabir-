"use client";

import { FormEvent, useState } from "react";

export default function LoginForm() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier, password }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setError(result.error ?? "Unable to sign in."); return; }
      window.location.href = result.user.role === "Student" ? "/student" : "/admin";
    } catch {
      setError("Unable to reach the login service. Make sure the development server is running.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="login-form" onSubmit={submit}><label className="field"><span>Email, phone or student ID</span><input required value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username" /></label><label className="field"><span>Password</span><input required type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" /></label><p className="helper">Students can sign in with their phone number or student ID. The initial student password is the date of birth; teachers use the password set by their school administrator after superadmin approval.</p>{error && <p className="login-error" role="alert">{error}</p>}<button className="button button-dark" disabled={busy}>{busy ? "Signing in…" : "Sign in ↗"}</button></form>;
}
