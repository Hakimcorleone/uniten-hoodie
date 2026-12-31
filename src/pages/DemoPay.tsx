import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { api } from "../lib/api";
import { rm } from "../lib/format";

const BANKS = ["FPX online banking", "Debit / credit card"];

export default function DemoPay() {
  const { id = "" } = useParams();
  const [sp] = useSearchParams();
  const token = sp.get("token") || "";
  const nav = useNavigate();
  const [order, setOrder] = useState<{ number: string; total_sen: number } | null>(null);
  const [bank, setBank] = useState(BANKS[0]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ order: { number: string; total_sen: number } }>(`/orders/${id}?token=${encodeURIComponent(token)}`).then((r) => setOrder(r.order));
  }, [id, token]);

  async function finish(result: "success" | "fail") {
    setBusy(true);
    await api(`/payments/demo/${id}/complete`, { method: "POST", json: { token, result } });
    nav(`/order/${id}?token=${encodeURIComponent(token)}`);
  }

  return (
    <div className="min-h-screen bg-[#eef1f5] grid place-items-center p-5">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-[#1d3557] text-white px-6 py-4">
          <p className="text-xs uppercase tracking-widest opacity-70">Demo payment gateway</p>
          <p className="font-semibold">Test only. No real money moves.</p>
        </div>
        <div className="p-6">
          {order && (
            <div className="flex justify-between items-baseline">
              <p className="text-sm text-neutral-500">Order {order.number}</p>
              <p className="text-2xl font-bold">{rm(order.total_sen)}</p>
            </div>
          )}
          <p className="mt-6 text-sm font-semibold">Payment method</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {BANKS.map((b) => (
              <button key={b} onClick={() => setBank(b)} className={`text-sm rounded-lg border px-3 py-2.5 text-left ${b === bank ? "border-[#1d3557] bg-[#1d3557]/5 font-semibold" : "border-neutral-200"}`}>
                {b}
              </button>
            ))}
          </div>
          <button disabled={busy} onClick={() => finish("success")} className="mt-6 w-full rounded-lg bg-[#1d3557] text-white py-3 font-semibold disabled:opacity-50">
            Simulate successful payment
          </button>
          <button disabled={busy} onClick={() => finish("fail")} className="mt-2 w-full rounded-lg border border-neutral-300 py-3 text-sm">
            Simulate failed payment
          </button>
          <p className="mt-4 text-xs text-neutral-500 text-center">This page is replaced by ToyyibPay when real payments are switched on.</p>
        </div>
      </div>
    </div>
  );
}
