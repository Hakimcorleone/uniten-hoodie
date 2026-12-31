import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "../lib/api";
import { useStore } from "../lib/store";
import { useConfig } from "../lib/useConfig";

function GoogleButton({ next }: { next: string }) {
  const cfg = useConfig();
  if (!cfg?.googleAuth) return null;
  return (
    <>
      <a href={`/api/auth/google/start?next=${encodeURIComponent(next)}`} className="btn w-full border border-black/15 bg-white hover:bg-neutral-50">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        Continue with Google
      </a>
      <div className="flex items-center gap-3 text-xs text-neutral-400"><span className="h-px flex-1 bg-black/10" />or with email<span className="h-px flex-1 bg-black/10" /></div>
    </>
  );
}

function Shell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-2">
      <div className="hidden lg:flex relative bg-burgundy-900 text-ivory overflow-hidden grain items-end p-12">
        <img src="/products/hoodie-front.webp" alt="" className="absolute inset-0 m-auto w-[80%] float drop-shadow-[0_40px_60px_rgba(0,0,0,.5)]" />
        <p className="display text-7xl relative">Wear the<br />campus.</p>
      </div>
      <div className="flex items-center justify-center px-5 pt-28 pb-16">
        <div className="w-full max-w-sm fade-up">
          <h1 className="display text-5xl text-burgundy-900">{title}</h1>
          <p className="mt-2 text-neutral-600">{sub}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const [sp] = useSearchParams();
  const next = sp.get("next") || "/account";
  const nav = useNavigate();
  const { refreshMe } = useStore();
  const [f, setF] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Shell title="Log in" sub="Track orders and your affiliate sales.">
      {sp.get("error") === "google" && <p className="text-sm text-burgundy mb-4">Google sign-in didn't finish. Please try again.</p>}
      <div className="space-y-4 mb-4"><GoogleButton next={next} /></div>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api("/auth/login", { method: "POST", json: f });
            await refreshMe();
            nav(next.startsWith("/") ? next : "/account");
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div><label className="label">Email</label><input className="field" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></div>
        <div><label className="label">Password</label><input className="field" type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" /></div>
        {error && <p className="text-sm text-burgundy">{error}</p>}
        <button className="btn btn-dark w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        <p className="text-sm text-center text-neutral-600">New here? <Link className="underline font-medium" to={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link></p>
      </form>
    </Shell>
  );
}

export function Register() {
  const [sp] = useSearchParams();
  const next = sp.get("next") || "/account";
  const nav = useNavigate();
  const { refreshMe } = useStore();
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Shell title="Join" sub="One account for orders and the affiliate program.">
      <div className="space-y-4 mb-4"><GoogleButton next={next} /></div>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api("/auth/register", { method: "POST", json: f });
            await refreshMe();
            nav(next.startsWith("/") ? next : "/account");
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div><label className="label">Full name</label><input className="field" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></div>
        <div><label className="label">Email</label><input className="field" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></div>
        <div><label className="label">Phone (optional)</label><input className="field" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" /></div>
        <div><label className="label">Password</label><input className="field" type="password" required minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" /><p className="text-xs text-neutral-500 mt-1">At least 8 characters.</p></div>
        {error && <p className="text-sm text-burgundy">{error}</p>}
        <button className="btn btn-dark w-full" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        <p className="text-sm text-center text-neutral-600">Already have one? <Link className="underline font-medium" to={`/login?next=${encodeURIComponent(next)}`}>Log in</Link></p>
      </form>
    </Shell>
  );
}
