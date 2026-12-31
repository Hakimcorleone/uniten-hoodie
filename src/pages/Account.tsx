import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Copy, Check, MousePointerClick, ShoppingBag, Wallet, TrendingUp } from "lucide-react";
import { api } from "../lib/api";
import { useStore } from "../lib/store";
import { rm, rm2, date } from "../lib/format";

type Aff = {
  affiliate: { id: string; code: string; payout_details: string | null } | null;
  per_unit_sen: number;
  referral_days: number;
  stats: { clicks: number; orders: number; sales_sen: number; pending_sen: number; paid_sen: number };
  recent: { number: string; created_at: number; subtotal_sen: number; units: number; commission_sen: number | null; commission_status: string | null }[];
  handover: { number: string; name: string; phone: string; status: string; created_at: number; items: string; units: number }[];
};

export default function Account() {
  const { me, meLoaded, refreshMe } = useStore();
  const nav = useNavigate();
  const [orders, setOrders] = useState<{ id: string; number: string; token: string; total_sen: number; status: string; created_at: number }[]>([]);
  const [aff, setAff] = useState<Aff | null>(null);
  const [tab, setTab] = useState<"affiliate" | "orders">("affiliate");

  const loadAff = () => api<Aff>("/affiliate/me").then(setAff);
  useEffect(() => {
    if (meLoaded && !me.user) nav("/login?next=/account");
    if (me.user) {
      api("/account/orders").then((r) => setOrders(r.orders));
      loadAff();
    }
  }, [meLoaded, me.user]);

  if (!me.user) return <div className="pt-40 pb-40 text-center text-neutral-400">Loading…</div>;

  return (
    <div className="pt-24 pb-24 mx-auto max-w-6xl px-5 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-neutral-500">Hi, {me.user.name.split(" ")[0]}</p>
          <h1 className="display text-5xl md:text-6xl text-burgundy-900">My account</h1>
        </div>
        <button
          className="text-sm underline text-neutral-600"
          onClick={async () => {
            await api("/auth/logout", { method: "POST" });
            await refreshMe();
            nav("/");
          }}
        >
          Log out
        </button>
      </div>
      <div className="mt-8 inline-flex rounded-full bg-black/5 p-1">
        {(["affiliate", "orders"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-5 py-2 rounded-full text-sm font-semibold capitalize ${tab === t ? "bg-white shadow" : "text-neutral-600"}`}>
            {t === "affiliate" ? "Affiliate" : "My orders"}
          </button>
        ))}
      </div>

      {tab === "orders" && (
        <div className="mt-8 card divide-y divide-black/5">
          {orders.length === 0 && <p className="p-8 text-center text-neutral-500">No orders yet.</p>}
          {orders.map((o) => (
            <Link key={o.id} to={`/order/${o.id}?token=${o.token}`} className="flex items-center justify-between p-5 hover:bg-black/[0.02]">
              <div>
                <p className="font-semibold">{o.number}</p>
                <p className="text-sm text-neutral-500">{date(o.created_at)}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{rm(o.total_sen)}</p>
                <StatusPill s={o.status} />
              </div>
            </Link>
          ))}
        </div>
      )}

      {tab === "affiliate" && aff && (aff.affiliate ? <AffDash aff={aff} reload={loadAff} /> : <JoinCard phone={me.user.phone || ""} onJoined={async (j) => { await api("/affiliate/join", { method: "POST", json: j }); await refreshMe(); loadAff(); }} />)}
    </div>
  );
}

export function StatusPill({ s }: { s: string }) {
  const map: Record<string, string> = {
    paid: "bg-green-100 text-green-800",
    shipped: "bg-sky-100 text-sky-800",
    pending: "bg-neutral-100 text-neutral-700",
    failed: "bg-red-100 text-red-800",
    cancelled: "bg-red-100 text-red-800",
    void: "bg-red-100 text-red-800",
    active: "bg-green-100 text-green-800",
    suspended: "bg-red-100 text-red-800",
  };
  return <span className={`inline-block mt-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${map[s] || "bg-neutral-100"}`}>{s}</span>;
}

function JoinCard({ phone: initial, onJoined }: { phone: string; onJoined: (j: { phone: string; share_contact: boolean }) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState(initial);
  const [ok, setOk] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="mt-8 rounded-3xl bg-burgundy text-ivory p-8 md:p-12 grain relative overflow-hidden">
      <h2 className="display text-5xl md:text-6xl">Earn with your link</h2>
      <p className="mt-3 max-w-lg text-ivory/75">
        Get your own link and earn on every hoodie sold through it. You are also the collection agent for your buyers: they collect their hoodie from you.
      </p>
      <div className="mt-6 max-w-sm space-y-4 relative">
        <div>
          <label className="block text-xs font-semibold text-ivory/70 mb-1">Phone / WhatsApp</label>
          <input className="field text-ink" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="012-345 6789" />
        </div>
        <label className="flex items-start gap-3 text-sm cursor-pointer">
          <input type="checkbox" className="mt-0.5 w-4 h-4" checked={ok} onChange={(e) => setOk(e.target.checked)} />
          <span>I agree that my name, phone and email are shown to buyers who use my link, so they can collect their hoodie from me.</span>
        </label>
        {error && <p className="text-sm bg-white/10 rounded-lg p-3">{error}</p>}
        <button
          disabled={busy || !ok || !phone.trim()}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await onJoined({ phone, share_contact: ok });
            } catch (e) {
              setError((e as Error).message);
            }
            setBusy(false);
          }}
          className="btn btn-ivory"
        >
          {busy ? "Setting up…" : "Get my affiliate link"}
        </button>
      </div>
    </div>
  );
}

function AffDash({ aff, reload }: { aff: Aff; reload: () => void }) {
  const link = `${window.location.origin}/?ref=${aff.affiliate!.code}`;
  const [copied, setCopied] = useState(false);
  const [payout, setPayout] = useState(aff.affiliate!.payout_details || "");
  const [saved, setSaved] = useState(false);
  const s = aff.stats;
  const conv = s.clicks ? ((s.orders / s.clicks) * 100).toFixed(1) : "0.0";
  return (
    <div className="mt-8 space-y-6">
      <div className="rounded-3xl bg-burgundy-900 text-ivory p-6 md:p-8 grain relative overflow-hidden">
        <p className="text-xs uppercase tracking-[0.3em] text-ivory/60">Your link · {rm(aff.per_unit_sen)} per hoodie</p>
        <div className="mt-3 flex flex-col sm:flex-row gap-3">
          <div className="flex-1 rounded-xl bg-white/10 px-4 py-3 font-mono text-sm truncate">{link}</div>
          <button
            className="btn btn-ivory"
            onClick={() => {
              navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy link</>}
          </button>
        </div>
        <p className="mt-3 text-xs text-ivory/60">
          Code <b>{aff.affiliate!.code}</b>. A sale counts if the buyer pays within {aff.referral_days} days of clicking your link.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat icon={<MousePointerClick size={18} />} label="Clicks" value={String(s.clicks)} />
        <Stat icon={<ShoppingBag size={18} />} label="Sales" value={String(s.orders)} sub={`${conv}% of clicks`} />
        <Stat icon={<TrendingUp size={18} />} label="Sales value" value={rm(s.sales_sen)} />
        <Stat icon={<Wallet size={18} />} label="Commission owed" value={rm2(s.pending_sen)} sub={`${rm2(s.paid_sen)} paid out`} />
      </div>

      <div className="card overflow-hidden">
        <p className="p-5 font-semibold border-b border-black/5">Sales from your link</p>
        {aff.recent.length === 0 ? (
          <p className="p-8 text-center text-neutral-500 text-sm">No sales yet. Share your link to get started.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-neutral-500"><tr><th className="p-4">Order</th><th className="p-4">Date</th><th className="p-4">Units</th><th className="p-4">Value</th><th className="p-4">Your commission</th></tr></thead>
              <tbody className="divide-y divide-black/5">
                {aff.recent.map((r) => (
                  <tr key={r.number}>
                    <td className="p-4 font-medium">{r.number}</td>
                    <td className="p-4 text-neutral-600">{date(r.created_at)}</td>
                    <td className="p-4">{r.units}</td>
                    <td className="p-4">{rm(r.subtotal_sen)}</td>
                    <td className="p-4">{rm2(r.commission_sen || 0)} {r.commission_status && <StatusPill s={r.commission_status} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="p-5 border-b border-black/5">
          <p className="font-semibold">Buyers to hand over</p>
          <p className="text-sm text-neutral-500 mt-1">You are the collection agent for these buyers. They see your name, phone and email.</p>
        </div>
        {aff.handover.length === 0 ? (
          <p className="p-8 text-center text-neutral-500 text-sm">No buyers yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-neutral-500"><tr><th className="p-4">Order</th><th className="p-4">Buyer</th><th className="p-4">Phone</th><th className="p-4">Pieces</th><th className="p-4">Colour and size</th></tr></thead>
              <tbody className="divide-y divide-black/5 align-top">
                {aff.handover.map((h) => (
                  <tr key={h.number}>
                    <td className="p-4 font-medium">{h.number}<br /><StatusPill s={h.status} /></td>
                    <td className="p-4">{h.name}</td>
                    <td className="p-4"><a className="underline" href={`https://wa.me/${h.phone.replace(/[^0-9]/g, "").replace(/^0/, "60")}`}>{h.phone}</a></td>
                    <td className="p-4">{h.units}</td>
                    <td className="p-4 text-neutral-600">{h.items}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card p-6">
        <p className="font-semibold">How we pay you</p>
        <p className="text-sm text-neutral-500 mt-1">Tell us how you'd like to get your commission, for example DuitNow ID or the bank account name to send to.</p>
        <textarea className="field mt-4 min-h-24" value={payout} onChange={(e) => { setPayout(e.target.value); setSaved(false); }} />
        <button
          className="btn btn-dark mt-3"
          onClick={async () => {
            await api("/affiliate/me", { method: "PATCH", json: { payout_details: payout } });
            setSaved(true);
            reload();
          }}
        >
          {saved ? "Saved" : "Save"}
        </button>
      </div>
    </div>
  );
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 text-burgundy">{icon}<span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{label}</span></div>
      <p className="mt-3 text-2xl md:text-3xl font-bold">{value}</p>
      {sub && <p className="text-xs text-neutral-500 mt-1">{sub}</p>}
    </div>
  );
}
