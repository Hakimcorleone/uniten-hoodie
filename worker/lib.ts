export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** "demo" (default) or "chip" */
  PAYMENT_MODE?: string;
  /** CHIP Collect secret key. A test key means test payments, a live key means real money. */
  CHIP_SECRET_KEY?: string;
  CHIP_BRAND_ID?: string;
  /** Public site URL used for payment return/callback links. Falls back to request origin. */
  APP_URL?: string;
  /** Comma separated emails that get admin access when they register or log in. */
  ADMIN_EMAILS?: string;
  /** Resend API key for order emails. Without it, no email is sent. */
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  /** Google sign-in (OAuth client for a web app). */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}

export type User = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  is_admin: number;
};

const enc = new TextEncoder();

export function now() {
  return Date.now();
}

export function randomId(prefix = "", bytes = 12) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return prefix + toB64url(b);
}

export function toB64url(b: Uint8Array) {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function toHex(buf: ArrayBuffer) {
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function sha256(s: string) {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

export async function hashPassword(password: string, salt?: string) {
  const s = salt ?? randomId("", 16);
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(s), iterations: 100000 },
    key,
    256,
  );
  return { hash: toHex(bits), salt: s };
}

export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export function isAdminEmail(env: Env, email: string) {
  const list = (env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

export async function getSettings(db: D1Database) {
  const { results } = await db.prepare("SELECT key, value FROM settings").all<{ key: string; value: string }>();
  const map: Record<string, string> = {};
  for (const r of results) map[r.key] = r.value;
  return {
    /** Flat affiliate commission per piece sold, in sen. */
    commission_per_unit_sen: Number(map.commission_per_unit_sen ?? 1000),
    shipping_sen: Number(map.shipping_sen ?? 800),
    free_shipping_min_sen: Number(map.free_shipping_min_sen ?? 20000),
    referral_days: Number(map.referral_days ?? 30),
    preorder_enabled: Number(map.preorder_enabled ?? 0),
    preorder_target: Number(map.preorder_target ?? 500),
    preorder_close_at: Number(map.preorder_close_at ?? 0),
    preorder_delivery_text: map.preorder_delivery_text ?? "",
    delivery_note: map.delivery_note ?? "Free. Collect from our agent.",
    default_agent_code: (map.default_agent_code ?? "").toUpperCase(),
    social_proof_enabled: Number(map.social_proof_enabled ?? 1),
    /** Flat postage per order when the buyer picks Pos instead of agent pickup. */
    postage_sen: Number(map.postage_sen ?? 1000),
    packages: parsePackages(map.packages),
  };
}

/** pieces is the exact count, or the minimum when flexible is true (then the price scales per piece). */
export type Package = { id: string; name: string; pieces: number; price_sen: number; flexible?: boolean };

export const MAX_PIECES = 50;
export const packagePrice = (p: Package, n: number) => (p.flexible ? Math.round((p.price_sen * n) / p.pieces) : p.price_sen);

function parsePackages(raw?: string): Package[] {
  try {
    const a = JSON.parse(raw || "[]");
    if (Array.isArray(a))
      return a
        .filter((p) => p && p.id && p.name && p.pieces > 0 && p.price_sen > 0)
        .map((p) => ({ id: String(p.id), name: String(p.name), pieces: Math.floor(p.pieces), price_sen: Math.round(p.price_sen), flexible: !!p.flexible }));
  } catch {}
  return [];
}

/** Units in paid or shipped orders. This is the real number shown on the pre-order counter. */
export async function unitsSold(db: D1Database) {
  const r = await db
    .prepare(
      "SELECT COALESCE(SUM(oi.qty * oi.pieces),0) AS n FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status IN ('paid','shipped')",
    )
    .first<{ n: number }>();
  return r?.n ?? 0;
}

export function orderNumber() {
  const d = new Date(Date.now() + 8 * 3600 * 1000); // MYT
  const ymd = d.toISOString().slice(2, 10).replace(/-/g, "");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = crypto.getRandomValues(new Uint8Array(4));
  const tail = [...b].map((x) => alphabet[x % alphabet.length]).join("");
  return `UH${ymd}-${tail}`;
}

export function affiliateCode(name: string) {
  const base = name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6) || "UNITEN";
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = crypto.getRandomValues(new Uint8Array(3));
  return base + [...b].map((x) => alphabet[x % alphabet.length]).join("");
}

export function paymentMode(env: Env): "demo" | "chip" {
  if (env.PAYMENT_MODE === "chip" && env.CHIP_SECRET_KEY && env.CHIP_BRAND_ID) return "chip";
  return "demo";
}

/**
 * Marks an order paid (once) and records the affiliate commission.
 * Safe to call more than once for the same order.
 */
export async function markOrderPaid(db: D1Database, orderId: string, ref: string | null) {
  const res = await db
    .prepare("UPDATE orders SET status='paid', paid_at=?, payment_ref=? WHERE id=? AND status IN ('pending','failed')")
    .bind(now(), ref, orderId)
    .run();
  if (!res.meta.changes) return false;
  const order = await db
    .prepare("SELECT o.id, o.affiliate_id, (SELECT COALESCE(SUM(qty * pieces),0) FROM order_items WHERE order_id = o.id) AS units FROM orders o WHERE o.id=?")
    .bind(orderId)
    .first<{ id: string; affiliate_id: string | null; units: number }>();
  if (order?.affiliate_id) {
    const s = await getSettings(db);
    const amount = order.units * s.commission_per_unit_sen;
    await db
      .prepare(
        "INSERT OR IGNORE INTO commissions (affiliate_id, order_id, amount_sen, rate_bp, per_unit_sen, status, created_at) VALUES (?,?,?,0,?, 'pending', ?)",
      )
      .bind(order.affiliate_id, order.id, amount, s.commission_per_unit_sen, now())
      .run();
  }
  return true;
}

/** The agent's contact, only if they agreed to share it with buyers. */
export async function agentContact(db: D1Database, agentId: string | null) {
  if (!agentId) return null;
  const a = await db
    .prepare("SELECT u.name, u.phone, u.email, a.share_contact FROM affiliates a JOIN users u ON u.id = a.user_id WHERE a.id = ?")
    .bind(agentId)
    .first<{ name: string; phone: string | null; email: string; share_contact: number }>();
  if (!a || !a.share_contact) return null;
  return { name: a.name, phone: a.phone, email: a.email };
}

export const itemLines = (items: { name: string; size: string; qty: number }[]) =>
  items.map((i) => `${i.qty > 1 ? i.qty + " × " : ""}${i.name}: ${i.size}`);
