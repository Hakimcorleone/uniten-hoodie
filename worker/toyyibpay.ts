import type { Env } from "./lib";

const clean = (s: string, max: number) => s.replace(/[^A-Za-z0-9 _]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

function base(env: Env) {
  return (env.TOYYIBPAY_BASE_URL || "https://dev.toyyibpay.com").replace(/\/$/, "");
}

export async function createBill(
  env: Env,
  o: { id: string; number: string; total_sen: number; name: string; email: string; phone: string },
  appUrl: string,
) {
  const body = new URLSearchParams({
    userSecretKey: env.TOYYIBPAY_SECRET_KEY!,
    categoryCode: env.TOYYIBPAY_CATEGORY_CODE!,
    billName: clean(`Order ${o.number}`, 30),
    billDescription: clean(`UNITEN Hoodie order ${o.number}`, 100),
    billPriceSetting: "1",
    billPayorInfo: "1",
    billAmount: String(o.total_sen),
    billReturnUrl: `${appUrl}/api/payments/toyyibpay/return`,
    billCallbackUrl: `${appUrl}/api/payments/toyyibpay/callback`,
    billExternalReferenceNo: o.id,
    billTo: o.name.slice(0, 60),
    billEmail: o.email,
    billPhone: o.phone.replace(/[^0-9]/g, ""),
    billPaymentChannel: "2",
    billExpiryDays: "3",
  });
  const r = await fetch(`${base(env)}/index.php/api/createBill`, { method: "POST", body });
  const text = await r.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("ToyyibPay createBill failed: " + text.slice(0, 200));
  }
  const code = Array.isArray(data) ? (data[0] as { BillCode?: string })?.BillCode : undefined;
  if (!code) throw new Error("ToyyibPay createBill failed: " + text.slice(0, 200));
  return { billCode: code, url: `${base(env)}/${code}` };
}

/** Asks ToyyibPay directly whether the bill was paid, so a forged callback can't mark an order paid. */
export async function verifyBillPaid(env: Env, billCode: string, orderId: string, totalSen: number) {
  const body = new URLSearchParams({ billCode, billpaymentStatus: "1" });
  const r = await fetch(`${base(env)}/index.php/api/getBillTransactions`, { method: "POST", body });
  const text = await r.text();
  let rows: Array<Record<string, string>> = [];
  try {
    const d = JSON.parse(text);
    if (Array.isArray(d)) rows = d;
  } catch {
    return null;
  }
  const hit = rows.find(
    (t) =>
      String(t.billpaymentStatus) === "1" &&
      (!t.billExternalReferenceNo || t.billExternalReferenceNo === orderId) &&
      Math.round(parseFloat(t.billpaymentAmount || "0") * 100) === totalSen,
  );
  return hit ? hit.billpaymentInvoiceNo || hit.refno || billCode : null;
}
