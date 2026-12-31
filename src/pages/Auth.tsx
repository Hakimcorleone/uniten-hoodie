import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "../lib/api";
import { useStore } from "../lib/store";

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
