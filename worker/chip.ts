import type { Env } from "./lib";

// CHIP Collect API. Test and live use the same host; the secret key decides which mode you are in.
const BASE = "https://gate.chip-in.asia/api/v1";

const PAID = new Set(["paid", "cleared", "settled"]);
const FAILED = new Set(["error", "cancelled", "expired", "blocked"]);

type Purchase = {
  id: string;
  status: string;
  reference?: string;
  checkout_url?: string;
  purchase?: { total?: number; currency?: string };
};

async function chip<T>(env: Env, path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(BASE + path, {
    ...init,
    headers: { Authorization: `Bearer ${env.CHIP_SECRET_KEY}`, "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`CHIP ${path} failed (${r.status}): ${text.slice(0, 300)}`);
  return JSON.parse(text) as T;
}

export async function createPurchase(
  env: Env,
  o: { id: string; number: string; name: string; email: string; phone: string },
  lines: { name: string; size: string; qty: number; price_sen: number }[],
  shippingSen: number,
  appUrl: string,
) {
  const products = lines.map((l) => ({ name: `${l.name} (${l.size})`.slice(0, 256), price: l.price_sen, quantity: String(l.qty) }));
  if (shippingSen > 0) products.push({ name: "Delivery", price: shippingSen, quantity: "1" });
  const ret = `${appUrl}/api/payments/chip/return?order_id=${encodeURIComponent(o.id)}`;
  const p = await chip<Purchase>(env, "/purchases/", {
    method: "POST",
    body: JSON.stringify({
      brand_id: env.CHIP_BRAND_ID,
      reference: o.number,
      client: { email: o.email, full_name: o.name.slice(0, 1000), phone: o.phone },
      purchase: { currency: "MYR", products },
      success_redirect: ret,
      failure_redirect: ret,
      cancel_redirect: `${appUrl}/checkout`,
      success_callback: `${appUrl}/api/payments/chip/callback`,
      send_receipt: true,
    }),
  });
  if (!p.checkout_url) throw new Error("CHIP gave no checkout_url");
  return { purchaseId: p.id, url: p.checkout_url };
}

/** Asks CHIP directly for the purchase, so a forged callback can't mark an order paid. */
export async function checkPurchase(env: Env, purchaseId: string, orderNumber: string, totalSen: number) {
  const p = await chip<Purchase>(env, `/purchases/${encodeURIComponent(purchaseId)}/`);
  const amountOk = p.purchase?.total === undefined || p.purchase.total === totalSen;
  const refOk = !p.reference || p.reference === orderNumber;
  if (PAID.has(p.status) && amountOk && refOk) return { state: "paid" as const, ref: p.id };
  if (FAILED.has(p.status)) return { state: "failed" as const, ref: p.id };
  return { state: "pending" as const, ref: p.id };
}
