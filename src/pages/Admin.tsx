import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useNavigate } from "react-router";
import { api, type Product } from "../lib/api";
import { useStore } from "../lib/store";
import { rm, rm2, date } from "../lib/format";
import { StatusPill } from "./Account";

export default function Admin() {
  const { me, meLoaded } = useStore();
  const nav = useNavigate();
  useEffect(() => {
    if (meLoaded && !me.user) nav("/login?next=/admin");
  }, [meLoaded, me.user]);
  if (!meLoaded) return <div className="pt-40 text-center text-neutral-400">Loading…</div>;
  if (!me.user?.is_admin) return <div className="pt-40 pb-40 text-center">This page is for the shop admin only.</div>;

  const tab = ({ isActive }: { isActive: boolean }) =>
    `px-4 py-2 rounded-full text-sm font-semibold ${isActive ? "bg-burgundy text-ivory" : "text-neutral-600 hover:bg-black/5"}`;
  return (
    <div className="pt-24 pb-24 mx-auto max-w-7xl px-5 md:px-8">
      <h1 className="display text-5xl text-burgundy-900">Admin</h1>
      <nav className="mt-6 flex flex-wrap gap-2">
        <NavLink end to="/admin" className={tab}>Overview</NavLink>
        <NavLink to="/admin/orders" className={tab}>Orders</NavLink>
        <NavLink to="/admin/affiliates" className={tab}>Affiliates</NavLink>
        <NavLink to="/admin/products" className={tab}>Products</NavLink>
        <NavLink to="/admin/settings" className={tab}>Settings</NavLink>
      </nav>
      <div className="mt-8">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="orders" element={<Orders />} />
          <Route path="affiliates" element={<Affiliates />} />
          <Route path="products" element={<Products />} />
          <Route path="settings" element={<Settings />} />
        </Routes>
      </div>
    </div>
  );
}

function Overview() {
  const [s, setS] = useState<any>(null);
  useEffect(() => {
    api("/admin/summary").then(setS);
  }, []);
  if (!s) return null;
  const max = Math.max(1, ...s.daily.map((d: any) => d.sen));
  return (
    <div className="space-y-6">
      {s.paymentMode === "demo" && (
        <p className="rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm p-4">
          Payments are in demo mode. Orders are test orders and no money is collected.
        </p>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card label="Revenue" value={rm(s.revenue_sen)} />
        <Card label="Paid orders" value={s.orders} />
        <Card label="Pieces sold" value={s.units_sold} sub="Counts toward the pre-order target" />
        <Card label="Commission owed" value={rm2(s.commission_owed_sen)} sub={`${s.affiliates} affiliates`} />
      </div>
      <div className="card p-6">
        <p className="font-semibold">Sales, last 30 days</p>
        {s.daily.length === 0 ? (
          <p className="text-sm text-neutral-500 mt-6">No paid orders yet.</p>
        ) : (
          <div className="mt-6 flex items-end gap-2 h-48">
            {s.daily.map((d: any) => (
              <div key={d.day} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                <div className="w-full max-w-10 rounded-t-md bg-burgundy" style={{ height: `${(d.sen / max) * 100}%` }} title={rm(d.sen)} />
                <span className="text-[10px] text-neutral-500 truncate">{d.day.slice(5)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Card({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{label}</p>
      <p className="mt-2 text-3xl font-bold">{value}</p>
      {sub && <p className="text-xs text-neutral-500 mt-1">{sub}</p>}
    </div>
  );
}

function Orders() {
  const [orders, setOrders] = useState<any[]>([]);
  const [filter, setFilter] = useState("");
  const load = () => api(`/admin/orders${filter ? `?status=${filter}` : ""}`).then((r) => setOrders(r.orders));
  useEffect(() => {
    load();
  }, [filter]);
  const setStatus = async (id: string, status: string) => {
    await api(`/admin/orders/${id}`, { method: "PATCH", json: { status } });
    load();
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        <a href="/api/admin/buyers.csv" className="text-sm px-3 py-1.5 rounded-full bg-burgundy text-ivory">Export buyers (CSV)</a>
        <button
          className="text-sm px-3 py-1.5 rounded-full border border-burgundy text-burgundy mr-2"
          onClick={async () => {
            const d = await api("/admin/notify-arrived", { method: "POST", json: {} });
            if (!d.mailReady) return alert("Email is not set up yet. Add the Resend key first.");
            if (!d.count) return alert("Every paid buyer has already been told.");
            if (!confirm(`Send the "your hoodie has arrived" email to ${d.count} buyer(s)? Agent pickup buyers get their agent's contact. Pos buyers are told their parcel will be posted.`)) return;
            const r = await api("/admin/notify-arrived", { method: "POST", json: { send: true } });
            alert(`Sent ${r.sent} of ${r.count} emails.`);
          }}
        >
          Email: hoodies arrived
        </button>
        {["", "paid", "shipped", "pending", "failed", "cancelled"].map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`text-sm px-3 py-1.5 rounded-full border ${filter === f ? "bg-ink text-white border-ink" : "border-black/10"}`}>
            {f || "All"}
          </button>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-neutral-500">
            <tr><th className="p-4">Order</th><th className="p-4">Customer</th><th className="p-4">Items</th><th className="p-4">Total</th><th className="p-4">Affiliate</th><th className="p-4">Status</th><th className="p-4"></th></tr>
          </thead>
          <tbody className="divide-y divide-black/5 align-top">
            {orders.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-neutral-500">No orders.</td></tr>}
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="p-4">
                  <p className="font-semibold">{o.number}</p>
                  <p className="text-xs text-neutral-500">{date(o.created_at)}</p>
                  <span className={`inline-block mt-1 text-[11px] font-semibold rounded-full px-2 py-0.5 ${o.delivery_method === "post" ? "bg-sky-100 text-sky-800" : "bg-neutral-100 text-neutral-700"}`}>{o.delivery_method === "post" ? "Pos" : "Agent pickup"}</span>
                </td>
                <td className="p-4">
                  <p>{o.name}</p>
                  <p className="text-xs text-neutral-500">{o.email} · {o.phone} {o.marketing_opt_in ? <span className="text-green-700">· offers OK</span> : null}</p>
                  <p className="text-xs text-neutral-500">{o.address1}{o.address2 ? `, ${o.address2}` : ""}, {o.postcode} {o.city}, {o.state}</p>
                </td>
                <td className="p-4">{o.items.map((i: any, k: number) => <p key={k}>{i.qty}× {i.pieces > 1 ? `${i.pieces}-pack ` : ""}{i.size}</p>)}</td>
                <td className="p-4 font-medium">{rm(o.total_sen)}</td>
                <td className="p-4">{o.affiliate_code || <span className="text-neutral-400">—</span>}</td>
                <td className="p-4"><StatusPill s={o.status} /></td>
                <td className="p-4 whitespace-nowrap">
                  {o.status === "paid" && <button className="text-xs underline mr-3" onClick={() => setStatus(o.id, "shipped")}>Mark shipped</button>}
                  {(o.status === "paid" || o.status === "shipped") && (
                    <button className="text-xs underline text-burgundy" onClick={() => confirm("Cancel this order? Its commission will be voided.") && setStatus(o.id, "cancelled")}>Cancel</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Affiliates() {
  const [list, setList] = useState<any[]>([]);
  const load = () => api("/admin/affiliates").then((r) => setList(r.affiliates));
  useEffect(() => {
    load();
  }, []);
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-neutral-500">
          <tr><th className="p-4">Affiliate</th><th className="p-4">Code</th><th className="p-4">Clicks</th><th className="p-4">Sales</th><th className="p-4">Value</th><th className="p-4">Owed</th><th className="p-4">Paid</th><th className="p-4">Payout to</th><th className="p-4"></th></tr>
        </thead>
        <tbody className="divide-y divide-black/5 align-top">
          {list.length === 0 && <tr><td colSpan={9} className="p-8 text-center text-neutral-500">No affiliates yet.</td></tr>}
          {list.map((a) => (
            <tr key={a.id}>
              <td className="p-4"><p className="font-medium">{a.name}</p><p className="text-xs text-neutral-500">{a.email}</p><StatusPill s={a.status} /></td>
              <td className="p-4 font-mono">{a.code}</td>
              <td className="p-4">{a.clicks}</td>
              <td className="p-4">{a.orders}</td>
              <td className="p-4">{rm(a.sales_sen)}</td>
              <td className="p-4 font-semibold">{rm2(a.pending_sen)}</td>
              <td className="p-4">{rm2(a.paid_sen)}</td>
              <td className="p-4 text-xs text-neutral-600 max-w-48 whitespace-pre-line">{a.payout_details || "—"}</td>
              <td className="p-4 whitespace-nowrap space-y-1">
                {a.pending_sen > 0 && (
                  <button
                    className="block text-xs underline"
                    onClick={async () => {
                      if (!confirm(`Record that you have paid ${a.name} ${rm2(a.pending_sen)}? This only updates the record. It does not send money.`)) return;
                      await api(`/admin/affiliates/${a.id}/mark-paid`, { method: "POST" });
                      load();
                    }}
                  >
                    Mark as paid
                  </button>
                )}
                <button
                  className="block text-xs underline text-neutral-500"
                  onClick={async () => {
                    await api(`/admin/affiliates/${a.id}`, { method: "PATCH", json: { status: a.status === "active" ? "suspended" : "active" } });
                    load();
                  }}
                >
                  {a.status === "active" ? "Suspend" : "Reactivate"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Products() {
  const [list, setList] = useState<Product[]>([]);
  const [edit, setEdit] = useState<Partial<Product> | null>(null);
  const load = () => api<{ products: Product[] }>("/admin/products").then((r) => setList(r.products));
  useEffect(() => {
    load();
  }, []);
  async function save() {
    if (!edit) return;
    const body = {
      ...edit,
      images: typeof edit.images === "string" ? (edit.images as unknown as string).split("\n").map((s) => s.trim()).filter(Boolean) : edit.images,
      sizes: typeof edit.sizes === "string" ? (edit.sizes as unknown as string).split(",").map((s) => s.trim()).filter(Boolean) : edit.sizes,
    };
    if (edit.id) await api(`/admin/products/${edit.id}`, { method: "PATCH", json: body });
    else await api(`/admin/products`, { method: "POST", json: body });
    setEdit(null);
    load();
  }
  return (
    <div className="space-y-4">
      <button className="btn btn-dark" onClick={() => setEdit({ name: "", price_sen: 11900, images: [], sizes: ["S", "M", "L", "XL", "XXL"], colours: [], active: true })}>Add product</button>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((p) => (
          <div key={p.id} className="card p-4 flex gap-4">
            <img src={p.images[0]} alt="" className="w-20 h-20 object-contain rounded-xl bg-[#ece4d6]" />
            <div className="flex-1">
              <p className="font-semibold">{p.name}</p>
              <p className="text-sm">{rm(p.price_sen)} {!p.active && <span className="text-xs text-burgundy">(hidden)</span>}</p>
              <button className="text-xs underline mt-2" onClick={() => setEdit(p)}>Edit</button>
            </div>
          </div>
        ))}
      </div>
      {edit && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" onClick={() => setEdit(null)}>
          <div className="bg-paper rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto space-y-3" onClick={(e) => e.stopPropagation()} data-lenis-prevent>
            <p className="font-semibold text-lg">{edit.id ? "Edit product" : "New product"}</p>
            <div><label className="label">Name</label><input className="field" value={edit.name || ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
            <div><label className="label">Tagline</label><input className="field" value={edit.tagline || ""} onChange={(e) => setEdit({ ...edit, tagline: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Price (RM)</label><input className="field" type="number" step="0.01" value={(edit.price_sen || 0) / 100} onChange={(e) => setEdit({ ...edit, price_sen: Math.round(Number(e.target.value) * 100) })} /></div>
              <div><label className="label">Was price (RM, optional)</label><input className="field" type="number" step="0.01" value={edit.compare_at_sen ? edit.compare_at_sen / 100 : ""} onChange={(e) => setEdit({ ...edit, compare_at_sen: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} /></div>
            </div>
            <div><label className="label">Description</label><textarea className="field min-h-24" value={edit.description || ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
            <div>
              <label className="label">Image links (one per line, first is main)</label>
              <textarea className="field min-h-24 font-mono text-xs" value={Array.isArray(edit.images) ? edit.images.join("\n") : (edit.images as any)} onChange={(e) => setEdit({ ...edit, images: e.target.value as any })} />
            </div>
            <div>
              <label className="label">Colours (buyers pick one per piece)</label>
              <div className="space-y-2">
                {(edit.colours || []).map((c, i) => (
                  <div key={i} className="grid grid-cols-[44px_1fr_1.4fr_auto] gap-2 items-center">
                    <input type="color" className="h-10 w-11 rounded-lg border border-black/10" value={c.hex} onChange={(e) => setEdit({ ...edit, colours: edit.colours!.map((x, k) => (k === i ? { ...x, hex: e.target.value } : x)) })} />
                    <input className="field" placeholder="Name" value={c.name} onChange={(e) => setEdit({ ...edit, colours: edit.colours!.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} />
                    <input className="field text-xs font-mono" placeholder="Image link (optional)" value={c.image || ""} onChange={(e) => setEdit({ ...edit, colours: edit.colours!.map((x, k) => (k === i ? { ...x, image: e.target.value } : x)) })} />
                    <button className="text-xs underline text-burgundy" onClick={() => setEdit({ ...edit, colours: edit.colours!.filter((_, k) => k !== i) })}>Remove</button>
                  </div>
                ))}
                <button className="text-sm underline" onClick={() => setEdit({ ...edit, colours: [...(edit.colours || []), { name: "", hex: "#1f2a44", image: "" }] })}>Add colour</button>
              </div>
            </div>
            <div><label className="label">Sizes (comma separated, max 5)</label><input className="field" value={Array.isArray(edit.sizes) ? edit.sizes.join(", ") : (edit.sizes as any)} onChange={(e) => setEdit({ ...edit, sizes: e.target.value as any })} /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.active !== false} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Show in shop</label>
            <div className="flex gap-2 pt-2">
              <button className="btn btn-dark" onClick={save}>Save</button>
              <button className="btn btn-ghost" onClick={() => setEdit(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Settings() {
  const [s, setS] = useState<any>(null);
  const [saved, setSaved] = useState(false);
  const [info, setInfo] = useState<{ mailReady: boolean; googleAuth: boolean }>({ mailReady: false, googleAuth: false });
  useEffect(() => {
    api("/admin/settings").then((r) => {
      setS(r.settings);
      setInfo({ mailReady: r.mailReady, googleAuth: r.googleAuth });
    });
  }, []);
  if (!s) return null;
  return (
    <div className="card p-6 max-w-lg space-y-4">
      <div><label className="label">Affiliate commission per hoodie (RM)</label><input className="field" type="number" step="0.5" value={s.commission_per_unit_sen / 100} onChange={(e) => setS({ ...s, commission_per_unit_sen: Math.round(Number(e.target.value) * 100) })} /></div>
      <div><label className="label">Referral window (days)</label><input className="field" type="number" value={s.referral_days} onChange={(e) => setS({ ...s, referral_days: Number(e.target.value) })} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Pos fee per order (RM)</label><input className="field" type="number" step="0.01" value={s.postage_sen / 100} onChange={(e) => setS({ ...s, postage_sen: Math.round(Number(e.target.value) * 100) })} /></div>
        <div>
          <label className="label">Default agent code (direct buyers)</label>
          <input className="field uppercase" value={s.default_agent_code || ""} onChange={(e) => setS({ ...s, default_agent_code: e.target.value.toUpperCase() })} placeholder="Affiliate code" />
        </div>
        <div className="col-span-2"><label className="label">Agent pickup note (shown at checkout)</label><input className="field" value={s.delivery_note || ""} onChange={(e) => setS({ ...s, delivery_note: e.target.value })} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!s.social_proof_enabled} onChange={(e) => setS({ ...s, social_proof_enabled: e.target.checked ? 1 : 0 })} /> Show "someone just bought" popups (real paid orders only)
      </label>
      <div className="text-xs text-neutral-600 rounded-xl bg-paper p-3 space-y-1">
        <p>Order emails: <b>{info.mailReady ? "on" : "off (add the Resend key)"}</b></p>
        <p>Google sign-in: <b>{info.googleAuth ? "on" : "off (add the Google client)"}</b></p>
      </div>
      <div className="pt-4 border-t border-black/10 space-y-3">
        <p className="font-semibold">Packages</p>
        <p className="text-xs text-neutral-500">The package price is what buyers pay. Tick "or more" to let buyers add extra pieces at the same price per piece. Pieces count toward the pre-order target and affiliate commission.</p>
        {(s.packages || []).map((pk: any, i: number) => (
          <div key={i} className="grid grid-cols-[1fr_70px_100px_auto_auto] gap-2 items-end">
            <div><label className="label">Name</label><input className="field" value={pk.name} onChange={(e) => setS({ ...s, packages: s.packages.map((x: any, k: number) => (k === i ? { ...x, name: e.target.value } : x)) })} /></div>
            <div><label className="label">Pieces</label><input className="field" type="number" min={1} value={pk.pieces} onChange={(e) => setS({ ...s, packages: s.packages.map((x: any, k: number) => (k === i ? { ...x, pieces: Number(e.target.value) } : x)) })} /></div>
            <div><label className="label">Price (RM)</label><input className="field" type="number" step="0.01" value={pk.price_sen / 100} onChange={(e) => setS({ ...s, packages: s.packages.map((x: any, k: number) => (k === i ? { ...x, price_sen: Math.round(Number(e.target.value) * 100) } : x)) })} /></div>
            <label className="text-xs pb-3 flex items-center gap-1" title="Buyers can take this many pieces or more, at the same price per piece">
              <input type="checkbox" checked={!!pk.flexible} onChange={(e) => setS({ ...s, packages: s.packages.map((x: any, k: number) => (k === i ? { ...x, flexible: e.target.checked } : x)) })} /> or more
            </label>
            <button className="text-xs underline text-burgundy pb-3" onClick={() => setS({ ...s, packages: s.packages.filter((_: any, k: number) => k !== i) })}>Remove</button>
          </div>
        ))}
        <button className="text-sm underline" onClick={() => setS({ ...s, packages: [...(s.packages || []), { id: "", name: "New pack", pieces: 3, price_sen: 27000 }] })}>Add package</button>
      </div>
      <div className="pt-4 border-t border-black/10 space-y-4">
        <p className="font-semibold">Pre-order</p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={!!s.preorder_enabled} onChange={(e) => setS({ ...s, preorder_enabled: e.target.checked ? 1 : 0 })} /> Pre-order mode on
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Target (pieces)</label><input className="field" type="number" value={s.preorder_target} onChange={(e) => setS({ ...s, preorder_target: Number(e.target.value) })} /></div>
          <div>
            <label className="label">Closing date (Malaysia time)</label>
            <input
              className="field"
              type="date"
              value={new Date(s.preorder_close_at + 8 * 36e5).toISOString().slice(0, 10)}
              onChange={(e) => e.target.value && setS({ ...s, preorder_close_at: Date.parse(e.target.value + "T23:59:59+08:00") })}
            />
          </div>
        </div>
        <div><label className="label">Estimated delivery (shown to buyers)</label><input className="field" value={s.preorder_delivery_text} onChange={(e) => setS({ ...s, preorder_delivery_text: e.target.value })} placeholder="e.g. Early March 2027" /></div>
      </div>
      <button
        className="btn btn-dark"
        onClick={async () => {
          await api("/admin/settings", { method: "PATCH", json: s });
          setSaved(true);
        }}
      >
        {saved ? "Saved" : "Save settings"}
      </button>
    </div>
  );
}
