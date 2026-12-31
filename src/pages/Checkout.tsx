import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Lock } from "lucide-react";
import { useStore } from "../lib/store";
import { api } from "../lib/api";
import { rm } from "../lib/format";

const STATES = ["Johor","Kedah","Kelantan","Melaka","Negeri Sembilan","Pahang","Perak","Perlis","Pulau Pinang","Sabah","Sarawak","Selangor","Terengganu","W.P. Kuala Lumpur","W.P. Labuan","W.P. Putrajaya"];

export default function Checkout() {
  const { cart, subtotal, me } = useStore();
  const [f, setF] = useState({ name: "", email: "", phone: "", address1: "", address2: "", city: "", postcode: "", state: "Selangor" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cfg, setCfg] = useState<{ paymentMode: string; shipping_sen: number; free_shipping_min_sen: number; delivery_note?: string; postage_sen?: number; preorder?: { closed: boolean; delivery_text: string } | null }>({ paymentMode: "", shipping_sen: 0, free_shipping_min_sen: 0 });
  const [optIn, setOptIn] = useState(false);
  const [delivery, setDelivery] = useState<"agent" | "post">("agent");
  const mode = cfg.paymentMode;

  useEffect(() => {
    api("/config").then(setCfg).catch(() => {});
  }, []);
  useEffect(() => {
    if (me.user) setF((x) => ({ ...x, name: x.name || me.user!.name, email: x.email || me.user!.email, phone: x.phone || me.user!.phone || "" }));
  }, [me.user]);

  // Shown to the buyer only. The server works out the real amount.
  const shipping = delivery === "post" ? (cfg.postage_sen ?? 1000) : 0;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api<{ redirectUrl: string }>("/orders", {
        method: "POST",
        json: { items: cart.map((l) => ({ productId: l.productId, packageId: l.packageId, sizes: l.sizes, colours: l.colours, qty: l.qty })), customer: f, marketingOptIn: optIn, delivery },
      });
      window.location.href = r.redirectUrl;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (!cart.length)
    return (
      <div className="pt-40 pb-32 text-center px-6">
        <p className="display text-5xl text-burgundy-900">Your bag is empty</p>
        <Link to="/product/uniten-varsity-hoodie" className="btn btn-dark mt-8">Shop the hoodie</Link>
      </div>
    );

  return (
    <div className="pt-24 pb-24 mx-auto max-w-6xl px-5 md:px-8">
      <h1 className="display text-5xl md:text-6xl text-burgundy-900">Checkout</h1>
      <form onSubmit={pay} className="mt-10 grid lg:grid-cols-[1.4fr_1fr] gap-10">
        <div className="space-y-8">
          {!me.user && (
            <p className="text-sm text-neutral-600">
              Have an account? <Link to="/login?next=/checkout" className="underline font-medium">Log in</Link> to track your orders. Or just check out as a guest.
            </p>
          )}
          <fieldset className="space-y-4">
            <legend className="font-semibold text-lg mb-2">Contact</legend>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><label className="label">Full name</label><input className="field" required value={f.name} onChange={set("name")} autoComplete="name" /></div>
              <div><label className="label">Phone</label><input className="field" required value={f.phone} onChange={set("phone")} placeholder="012-345 6789" autoComplete="tel" /></div>
            </div>
            <div><label className="label">Email</label><input className="field" type="email" required value={f.email} onChange={set("email")} autoComplete="email" /></div>
          </fieldset>
          <fieldset className="space-y-4">
            <legend className="font-semibold text-lg mb-2">Delivery</legend>
            <div className="grid sm:grid-cols-2 gap-3">
              {([
                ["agent", "Collect from agent (student UNITEN)", cfg.delivery_note || "Free. Collect from our agent.", "Free"],
                ["post", "Pos to my address", "We post it to the address below.", `+${rm(cfg.postage_sen ?? 1000)}`],
              ] as const).map(([v, t, d, p]) => (
                <button
                  type="button"
                  key={v}
                  onClick={() => setDelivery(v)}
                  className={`text-left rounded-2xl border-2 p-4 transition ${delivery === v ? "border-burgundy bg-burgundy/5" : "border-black/10 bg-white hover:border-black/30"}`}
                >
                  <div className="flex justify-between gap-2"><p className="font-semibold">{t}</p><p className="font-semibold text-burgundy">{p}</p></div>
                  <p className="text-xs text-neutral-500 mt-1">{d}</p>
                </button>
              ))}
            </div>
            <p className="font-semibold pt-2">Your address</p>
            <div><label className="label">Address line 1</label><input className="field" required value={f.address1} onChange={set("address1")} autoComplete="address-line1" /></div>
            <div><label className="label">Address line 2 (optional)</label><input className="field" value={f.address2} onChange={set("address2")} autoComplete="address-line2" /></div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div><label className="label">Postcode</label><input className="field" required value={f.postcode} onChange={set("postcode")} inputMode="numeric" autoComplete="postal-code" /></div>
              <div><label className="label">City</label><input className="field" required value={f.city} onChange={set("city")} autoComplete="address-level2" /></div>
              <div>
                <label className="label">State</label>
                <select className="field" value={f.state} onChange={set("state")}>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
              </div>
            </div>
          </fieldset>
          <div className="space-y-3">
            <label className="flex items-start gap-3 text-sm cursor-pointer">
              <input type="checkbox" className="mt-0.5 w-4 h-4 accent-[#591522]" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} />
              <span>Send me news and offers from UNITEN Hoodie by email, SMS or WhatsApp. You can stop them anytime.</span>
            </label>
            <p className="text-xs text-neutral-500">
              We use your name, phone, email and address to process your order and arrange collection. Your collection agent (the person whose link you used, or our own agent) will see your name, phone and order. We only send offers if you tick the box above. To see, change or delete your details, contact us.
            </p>
          </div>
        </div>

        <aside className="card p-6 h-fit lg:sticky lg:top-24">
          <p className="font-semibold text-lg">Order summary</p>
          <div className="mt-4 divide-y divide-black/5">
            {cart.map((l) => (
              <div key={l.key} className="flex gap-3 py-3">
                <div className="relative w-16 h-16 rounded-xl bg-[#ece4d6] shrink-0">
                  <img src={l.image} alt="" className="w-full h-full object-contain p-1" />
                  <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-burgundy text-ivory text-[11px] grid place-items-center">{l.qty}</span>
                </div>
                <div className="flex-1 text-sm"><p className="font-medium">{l.name}{l.pieces > 1 ? ` · ${l.packageName}` : ""}</p><p className="text-neutral-500">{l.sizes.map((s, i) => `${l.colours?.[i] ? l.colours[i] + " " : ""}${s}`).join(", ")}</p></div>
                <p className="text-sm font-medium">{rm(l.qty * l.price_sen)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-neutral-600">Subtotal</span><span>{rm(subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-neutral-600">Delivery</span><span>{delivery === "post" ? `Pos ${rm(shipping)}` : "Free (collect from agent, student UNITEN)"}</span></div>
            <div className="flex justify-between text-base font-semibold pt-2 border-t border-black/5"><span>Total</span><span>{rm(subtotal + shipping)}</span></div>
          </div>
          {cfg.preorder && (
            <p className="mt-4 text-xs text-neutral-600 bg-paper rounded-lg p-3">
              <b>Pre-order.</b> You pay now. Estimated delivery: {cfg.preorder.delivery_text || "To be confirmed"}.
            </p>
          )}
          {error && <p className="mt-4 text-sm text-burgundy bg-burgundy/5 rounded-lg p-3">{error}</p>}
          <button className="btn btn-dark w-full mt-6" disabled={busy || !!cfg.preorder?.closed}>
            <Lock size={16} /> {cfg.preorder?.closed ? "Pre-order closed" : busy ? "Opening payment…" : `Pay ${rm(subtotal + shipping)}`}
          </button>
          <p className="mt-3 text-xs text-neutral-500 text-center">
            {mode === "demo" ? "Demo mode: no real money is charged." : "You'll pay with FPX online banking or card on a secure page."}
          </p>
        </aside>
      </form>
    </div>
  );
}
