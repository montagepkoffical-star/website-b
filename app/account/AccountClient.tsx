"use client";
import { createBrowserClient } from "@supabase/ssr";
import { Eye, EyeOff, ArrowRight, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import "./account.css";

export default function AccountClient({ config }: { config: {url:string;key:string} }) {
  const search = useSearchParams();
  const next = search.get("next")?.startsWith("/") && !search.get("next")?.startsWith("//") ? search.get("next")! : "/products";
  const client = useMemo(() => createBrowserClient(config.url, config.key), [config.url, config.key]);
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email") || "").trim();
    const password = String(fields.get("password") || "");
    const result = mode === "sign-in" ? await client.auth.signInWithPassword({ email, password })
      : await client.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    setBusy(false);
    if (result.error) { setError(result.error.message); return; }
    if (result.data.session) location.assign(next);
    else setMessage("Check your email to confirm your account, then sign in.");
  }
  return <main className="account-page"><div className="account-card">
    <div className="account-intro"><span className="account-icon"><Sparkles size={22} /></span><p className="account-eyebrow">YOUR MONTAGEPK ACCOUNT</p><h1>{mode === "sign-in" ? "Welcome back" : "Make it yours"}</h1><p>Keep your offers, orders and verified reviews together.</p></div>
    <div className="account-tabs" role="tablist" aria-label="Account access"><button role="tab" aria-selected={mode === "sign-in"} onClick={() => { setMode("sign-in"); setError(""); setMessage(""); }}>Log in</button><button role="tab" aria-selected={mode === "sign-up"} onClick={() => { setMode("sign-up"); setError(""); setMessage(""); }}>Sign up</button></div>
    <form onSubmit={event => void submit(event)}><label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label><label>Password<span className="account-password"><input name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} minLength={6} required placeholder="At least 6 characters" /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></label>{error && <p className="account-error" role="alert">{error}</p>}{message && <p className="account-message" role="status">{message}</p>}<button className="account-submit" disabled={busy}>{busy ? "One moment…" : mode === "sign-in" ? "Log in" : "Create account"}<ArrowRight size={18} /></button></form>
    <p className="account-foot">{mode === "sign-in" ? "New here?" : "Already have an account?"} <button onClick={() => setMode(mode === "sign-in" ? "sign-up" : "sign-in")}>{mode === "sign-in" ? "Create an account" : "Log in"}</button></p>
  </div></main>;
}
