import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { api } from "../lib/api";
import { useStore } from "../lib/store";
import { rm, date } from "../lib/format";

type Order = {
  id: string; number: string; status: string; total_sen: number; subtotal_sen: number; shipping_sen: number; created_at: number;
  name: string; email: string; address1: string; address2: string | null; city: string; postcode: string; state: string;
  items: { name: string; size: string; qty: number; price_sen: number }[];
  agent: { name: string; phone: string | null; email: string } | null;
  delivery_method?: string;
};

export default function OrderStatus() {
  const { id = "" } = useParams();
  const [sp] = useSearchParams();
  const token = sp.get("token") || "";
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const { clear } = useStore();

  useEffect(() => {
    let stop = false;
    let tries = 0;
    const load = async () => {
      try {
        const r = await api<{ order: Order }>(`/orders/${id}?token=${encodeURIComponent(token)}`);
        if (stop) return;
        setOrder(r.order);
        if (r.order.status === "paid" || r.order.status === "shipped") clear();
        if (r.order.status === "pending" && tries++ < 20) setTimeout(load, 3000);
      } catch (e) {
        setError((e as Error).message);
      }
    };
    load();
    return () => { stop = true; };
  }, [id, token, clear]);

  if (error) return <div className="pt-40 pb-32 text-center">{error}</div>;
  if (!order) return <div className="pt-40 pb-32 text-center text-neutral-400">Loading…</div>;

  const paid = order.status === "paid" || order.status === "shipped";
  const failed = order.status === "failed" || order.status === "cancelled";
  return (
    <div className="pt-28 pb-24 mx-auto max-w-2xl px-5">
      <div className="text-center fade-up">
        {paid ? <CheckCircle2 className="mx-auto text-green-700" size={56} /> : failed ? <XCircle className="mx-auto text-burgundy" size={56} /> : <Clock className="mx-auto text-amber-700" size={56} />}
        <h1 className="display text-5xl md:text-6xl text-burgundy-900 mt-5">
          {paid ? "Thank you!" : failed ? "Payment not done" : "Waiting for payment"}
        </h1>
        <p className="mt-3 text-neutral-600">
          {paid ? `Order ${order.number} is paid. We'll pack it soon.` : failed ? "Your order was not paid. You can try again from your bag." : "We're checking with the bank. This page updates by itself."}
        </p>
      </div>
      <div className="card p-6 mt-10">
        <div className="flex justify-between text-sm"><span className="text-neutral-500">Order</span><span className="font-semibold">{order.number}</span></div>
        <div className="flex justify-between text-sm mt-1"><span className="text-neutral-500">Placed</span><span>{date(order.created_at)}</span></div>
        <div className="mt-5 divide-y divide-black/5">
          {order.items.map((i, k) => (
            <div key={k} className="flex justify-between py-3 text-sm"><span>{i.qty} × {i.name} ({i.size})</span><span>{rm(i.qty * i.price_sen)}</span></div>
          ))}
        </div>
        <div className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-neutral-500">Delivery</span><span>{order.shipping_sen ? `Pos ${rm(order.shipping_sen)}` : "Free (agent pickup)"}</span></div>
          <div className="flex justify-between font-semibold text-base"><span>Total</span><span>{rm(order.total_sen)}</span></div>
        </div>
        <div className="mt-5 pt-5 border-t border-black/5 text-sm">
          <p className="font-medium text-ink">{order.delivery_method === "post" ? "Delivery by Pos" : "Collect from your agent (student UNITEN)"}</p>
          {order.delivery_method === "post" ? (
            <p className="mt-1 text-neutral-600">We'll post your parcel to the address below once the hoodies arrive.</p>
          ) : order.agent ? (
            <div className="mt-1 text-neutral-700">
              <p>{order.agent.name}</p>
              {order.agent.phone && (
                <p>
                  <a className="underline" href={`https://wa.me/${order.agent.phone.replace(/[^0-9]/g, "").replace(/^0/, "60")}`}>{order.agent.phone}</a> (WhatsApp)
                </p>
              )}
              <p>{order.agent.email}</p>
              <p className="text-xs text-neutral-500 mt-1">We'll email you when your hoodie arrives. Then contact your agent to collect it.</p>
            </div>
          ) : (
            <p className="mt-1 text-neutral-600">We'll email you your agent's contact when your hoodie arrives.</p>
          )}
        </div>
        <div className="mt-5 pt-5 border-t border-black/5 text-sm text-neutral-600">
          <p className="font-medium text-ink">Your details</p>
          <p>{order.name}</p>
          <p>{order.address1}{order.address2 ? `, ${order.address2}` : ""}</p>
          <p>{order.postcode} {order.city}, {order.state}</p>
        </div>
      </div>
      <div className="mt-8 flex justify-center gap-3">
        <Link to="/" className="btn btn-ghost">Back to home</Link>
        {failed && <Link to="/checkout" className="btn btn-dark">Try again</Link>}
      </div>
    </div>
  );
}
