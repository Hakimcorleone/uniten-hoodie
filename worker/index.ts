import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import {
  type Env,
  type User,
  affiliateCode,
  getSettings,
  hashPassword,
  isAdminEmail,
  markOrderPaid,
  now,
  orderNumber,
  paymentMode,
  randomId,
  safeEqual,
  sha256,
  unitsSold,
  packagePrice,
  MAX_PIECES,
  agentContact,
  itemLines,
} from "./lib";
import { arrivedMail, confirmMail, mailReady, sendBatch, sendMail } from "./mail";
import { rmText } from "./money";
import { createPurchase, checkPurchase } from "./chip";

type Vars = { user: User | null };
type C = Context<{ Bindings: Env; Variables: Vars }>;

const app = new Hono<{ Bindings: Env; Variables: Vars }>().basePath("/api");

const SESSION_COOKIE = "uh_session";
const REF_COOKIE = "uh_ref";
const SESSION_DAYS = 30;

const err = (c: C, status: number, message: string) => c.json({ error: message }, status as 400);

const appUrl = (c: C) => (c.env.APP_URL || new URL(c.req.url).origin).replace(/\/$/, "");

const parseProduct = (p: Record<string, unknown>) => ({
  ...p,
  images: JSON.parse(String(p.images || "[]")),
  sizes: JSON.parse(String(p.sizes || "[]")),
  details: JSON.parse(String(p.details || "[]")),
  colours: JSON.parse(String(p.colours || "[]")),
  active: !!p.active,
});

// ---------- session middleware ----------
app.use("*", async (c, next) => {
  c.set("user", null);
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    const sid = await sha256(token);
    const row = await c.env.DB.prepare(
      `SELECT u.id, u.email, u.name, u.phone, u.is_admin, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    )
      .bind(sid)
      .first<User & { expires_at: number }>();
    if (row && row.expires_at > now()) {
      const { expires_at: _e, ...user } = row;
      if (!user.is_admin && isAdminEmail(c.env, user.email)) user.is_admin = 1;
      c.set("user", user);
    }
  }
  await next();
});

async function startSession(c: C, userId: string) {
  const token = randomId("", 32);
  await c.env.DB.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?,?,?)")
    .bind(await sha256(token), userId, now() + SESSION_DAYS * 864e5)
    .run();
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === "https:",
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

const requireUser = (c: C) => c.get("user");

// ---------- public ----------
app.get("/config", async (c) => {
  const s = await getSettings(c.env.DB);
  return c.json({
    paymentMode: paymentMode(c.env),
    shipping_sen: s.shipping_sen,
    free_shipping_min_sen: s.free_shipping_min_sen,
    commission_per_unit_sen: s.commission_per_unit_sen,
    packages: s.packages,
    delivery_note: s.delivery_note,
    googleAuth: !!(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET),
    postage_sen: s.postage_sen,
    socialProof: !!s.social_proof_enabled,
    preorder: s.preorder_enabled
      ? {
          target: s.preorder_target,
          sold: await unitsSold(c.env.DB),
          close_at: s.preorder_close_at,
          delivery_text: s.preorder_delivery_text,
          closed: !!s.preorder_close_at && now() > s.preorder_close_at,
        }
      : null,
  });
});

app.get("/products", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM products WHERE active = 1 ORDER BY sort, created_at").all();
  return c.json({ products: results.map(parseProduct) });
});

app.get("/products/:slug", async (c) => {
  const p = await c.env.DB.prepare("SELECT * FROM products WHERE slug = ?").bind(c.req.param("slug")).first();
  if (!p) return err(c, 404, "Product not found");
  return c.json({ product: parseProduct(p) });
});

// Recent real purchases for the "someone just bought" popups. No names or contact details.
app.get("/recent-purchases", async (c) => {
  const s = await getSettings(c.env.DB);
  if (!s.social_proof_enabled) return c.json({ items: [] });
  const { results } = await c.env.DB.prepare(
    `SELECT o.paid_at, oi.name, oi.size, oi.qty, oi.pieces FROM orders o JOIN order_items oi ON oi.order_id = o.id
     WHERE o.status IN ('paid','shipped') AND o.paid_at > ? ORDER BY o.paid_at DESC LIMIT 12`,
  )
    .bind(now() - 14 * 864e5)
    .all<{ paid_at: number; name: string; size: string; qty: number; pieces: number }>();
  const items = results.map((r) => {
    const pack = r.name.includes("·") ? r.name.split("·")[1].trim().split(" (")[0] : "Solo";
    const colours = [...new Set(r.size.split(",").map((x) => x.trim().split(" ").slice(0, -1).join(" ")).filter(Boolean))];
    return { pack, pieces: r.pieces * r.qty, colours, ago_ms: now() - r.paid_at };
  });
  return c.json({ items });
});

// ---------- auth ----------
app.post("/auth/register", async (c) => {
  const b = await c.req.json<{ name?: string; email?: string; password?: string; phone?: string }>().catch(() => ({}) as never);
  const name = (b.name || "").trim();
  const email = (b.email || "").trim().toLowerCase();
  const password = b.password || "";
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return err(c, 400, "Please enter your name and a valid email.");
  if (password.length < 8) return err(c, 400, "Password needs at least 8 characters.");
  const exists = await c.env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (exists) return err(c, 409, "An account with this email already exists. Please log in.");
  const { hash, salt } = await hashPassword(password);
  const id = randomId("usr_");
  await c.env.DB.prepare(
    "INSERT INTO users (id, email, name, phone, password_hash, salt, is_admin, created_at) VALUES (?,?,?,?,?,?,?,?)",
  )
    .bind(id, email, name, (b.phone || "").trim() || null, hash, salt, isAdminEmail(c.env, email) ? 1 : 0, now())
    .run();
  await startSession(c, id);
  return c.json({ ok: true });
});

app.post("/auth/login", async (c) => {
  const b = await c.req.json<{ email?: string; password?: string }>().catch(() => ({}) as never);
  const email = (b.email || "").trim().toLowerCase();
  const u = await c.env.DB.prepare("SELECT id, password_hash, salt FROM users WHERE email = ?")
    .bind(email)
    .first<{ id: string; password_hash: string; salt: string }>();
  if (!u) return err(c, 401, "Wrong email or password.");
  const { hash } = await hashPassword(b.password || "", u.salt);
  if (!safeEqual(hash, u.password_hash)) return err(c, 401, "Wrong email or password.");
  await startSession(c, u.id);
  return c.json({ ok: true });
});

// ---------- Google sign-in ----------
app.get("/auth/google/start", async (c) => {
  if (!c.env.GOOGLE_CLIENT_ID) return c.redirect("/login");
  const state = randomId("", 16);
  const next = (c.req.query("next") || "/account").startsWith("/") ? c.req.query("next") || "/account" : "/account";
  setCookie(c, "uh_gstate", `${state}|${next}`, { httpOnly: true, secure: true, sameSite: "Lax", path: "/", maxAge: 600 });
  const q = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${appUrl(c)}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
});

app.get("/auth/google/callback", async (c) => {
  const saved = getCookie(c, "uh_gstate") || "";
  deleteCookie(c, "uh_gstate", { path: "/" });
  const [state, next = "/account"] = saved.split("|");
  if (!state || state !== c.req.query("state") || !c.req.query("code")) return c.redirect("/login?error=google");
  const tr = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code: c.req.query("code")!,
      client_id: c.env.GOOGLE_CLIENT_ID!,
      client_secret: c.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${appUrl(c)}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tr.ok) return c.redirect("/login?error=google");
  const tok = await tr.json<{ id_token?: string }>();
  // The token came straight from Google over TLS with our client secret, so its claims can be read directly.
  const claims = JSON.parse(atob((tok.id_token || "..").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as {
    sub: string; email: string; email_verified: boolean; name?: string; aud: string;
  };
  if (claims.aud !== c.env.GOOGLE_CLIENT_ID || !claims.email_verified) return c.redirect("/login?error=google");
  const email = claims.email.toLowerCase();
  let u = await c.env.DB.prepare("SELECT id FROM users WHERE google_sub = ? OR email = ?").bind(claims.sub, email).first<{ id: string }>();
  if (!u) {
    const id = randomId("usr_");
    const { hash, salt } = await hashPassword(randomId("", 24));
    await c.env.DB.prepare(
      "INSERT INTO users (id, email, name, phone, password_hash, salt, is_admin, created_at, google_sub) VALUES (?,?,?,?,?,?,?,?,?)",
    )
      .bind(id, email, claims.name || email.split("@")[0], null, hash, salt, isAdminEmail(c.env, email) ? 1 : 0, now(), claims.sub)
      .run();
    u = { id };
  } else {
    await c.env.DB.prepare("UPDATE users SET google_sub = ? WHERE id = ? AND google_sub IS NULL").bind(claims.sub, u.id).run();
  }
  await startSession(c, u.id);
  return c.redirect(next);
});

app.post("/auth/logout", async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(await sha256(token)).run();
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
  return c.json({ ok: true });
});

app.get("/me", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ user: null, affiliate: null });
  const affiliate = await c.env.DB.prepare("SELECT id, code, status, payout_details FROM affiliates WHERE user_id = ?")
    .bind(user.id)
    .first();
  return c.json({ user: { ...user, is_admin: !!user.is_admin }, affiliate });
});

// ---------- affiliate tracking ----------
app.post("/track", async (c) => {
  const b = await c.req.json<{ code?: string; path?: string }>().catch(() => ({}) as never);
  const code = (b.code || "").trim().toUpperCase();
  if (!code) return c.json({ ok: false });
  const aff = await c.env.DB.prepare("SELECT id FROM affiliates WHERE code = ? AND status = 'active'")
    .bind(code)
    .first<{ id: string }>();
  if (!aff) return c.json({ ok: false });
  const s = await getSettings(c.env.DB);
  // Count a click once per browser per day per code.
  const seen = getCookie(c, `uh_clk_${code}`);
  if (!seen) {
    await c.env.DB.prepare("INSERT INTO clicks (affiliate_id, landing, created_at) VALUES (?,?,?)")
      .bind(aff.id, (b.path || "/").slice(0, 200), now())
      .run();
    setCookie(c, `uh_clk_${code}`, "1", { path: "/", maxAge: 86400, sameSite: "Lax" });
  }
  setCookie(c, REF_COOKIE, code, {
    httpOnly: true,
    path: "/",
    sameSite: "Lax",
    maxAge: s.referral_days * 86400,
    secure: new URL(c.req.url).protocol === "https:",
  });
  return c.json({ ok: true });
});

// ---------- orders & checkout ----------
type CheckoutBody = {
  items?: { productId: string; size?: string; sizes?: string[]; colours?: string[]; packageId?: string; qty: number }[];
  customer?: {
    name?: string;
    email?: string;
    phone?: string;
    address1?: string;
    address2?: string;
    city?: string;
    postcode?: string;
    state?: string;
  };
  marketingOptIn?: boolean;
  delivery?: "agent" | "post";
};

app.post("/orders", async (c) => {
  const b = await c.req.json<CheckoutBody>().catch(() => ({}) as CheckoutBody);
  const items = (b.items || []).filter((i) => i && i.productId && (i.size || i.sizes?.length) && i.qty > 0).slice(0, 20);
  if (!items.length) return err(c, 400, "Your bag is empty.");
  const pre = await getSettings(c.env.DB);
  if (pre.preorder_enabled && pre.preorder_close_at && now() > pre.preorder_close_at)
    return err(c, 400, "Pre-order has closed. Follow us for the next batch.");
  const cu = b.customer || {};
  const need = ["name", "email", "phone", "address1", "city", "postcode", "state"] as const;
  for (const k of need) if (!String(cu[k] || "").trim()) return err(c, 400, "Please fill in all delivery details.");
  const email = String(cu.email).trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return err(c, 400, "Please enter a valid email.");

  // Price everything on the server.
  const ids = [...new Set(items.map((i) => i.productId))];
  const { results: prods } = await c.env.DB.prepare(
    `SELECT id, name, price_sen, sizes, colours, colour_name, active FROM products WHERE id IN (${ids.map(() => "?").join(",")})`,
  )
    .bind(...ids)
    .all<{ id: string; name: string; price_sen: number; sizes: string; colours: string; colour_name: string | null; active: number }>();
  const byId = new Map(prods.map((p) => [p.id, p]));
  const packs = new Map(pre.packages.map((p) => [p.id, p]));
  const lines = [];
  for (const i of items) {
    const p = byId.get(i.productId);
    if (!p || !p.active) return err(c, 400, "One item in your bag is no longer available.");
    const pack = i.packageId ? packs.get(i.packageId) : undefined;
    if (i.packageId && !pack) return err(c, 400, "That package is no longer available. Please add it again.");
    const sizes = i.sizes?.length ? i.sizes : [i.size as string];
    const pieces = pack?.flexible ? sizes.length : (pack?.pieces ?? 1);
    if (pack?.flexible ? sizes.length < pack.pieces || sizes.length > MAX_PIECES : sizes.length !== pieces)
      return err(c, 400, "Please pick a size for every piece.");
    const allowed: string[] = JSON.parse(p.sizes);
    for (const sz of sizes) if (!allowed.includes(sz)) return err(c, 400, `Size ${sz} is not available.`);
    const colourList: string[] = (JSON.parse(p.colours || "[]") as { name: string }[]).map((x) => x.name);
    const fallback = colourList[0] || p.colour_name || "";
    const colours = sizes.map((_, k) => i.colours?.[k] || fallback);
    if (colourList.length) for (const cl of colours) if (!colourList.includes(cl)) return err(c, 400, `Colour ${cl} is not available.`);
    const label = sizes.map((sz, k) => (colours[k] ? `${colours[k]} ${sz}` : sz)).join(", ");
    const qty = Math.min(10, Math.max(1, Math.floor(i.qty)));
    lines.push({
      product_id: p.id,
      name: pack && pieces > 1 ? `${p.name} · ${pack.name} (${pieces} pcs)` : p.name,
      size: label,
      qty,
      pieces,
      price_sen: pack ? packagePrice(pack, pieces) : p.price_sen,
    });
  }
  const s = await getSettings(c.env.DB);
  const subtotal = lines.reduce((a, l) => a + l.qty * l.price_sen, 0);
  const delivery = b.delivery === "post" ? "post" : "agent";
  const shipping = delivery === "post" ? s.postage_sen : 0;
  const total = subtotal + shipping;

  // Affiliate attribution from the referral cookie. No self-referral.
  const user = c.get("user");
  let affiliateId: string | null = null;
  const ref = getCookie(c, REF_COOKIE);
  if (ref) {
    const aff = await c.env.DB.prepare(
      "SELECT a.id, a.user_id, u.email FROM affiliates a JOIN users u ON u.id = a.user_id WHERE a.code = ? AND a.status='active'",
    )
      .bind(ref)
      .first<{ id: string; user_id: string; email: string }>();
    if (aff && aff.user_id !== user?.id && aff.email !== email) affiliateId = aff.id;
  }
  // The collection agent is the affiliate whose link was used; direct buyers get the default agent.
  const wantsPost = b.delivery === "post";
  let agentId = wantsPost ? null : affiliateId;
  if (!agentId && !wantsPost && pre.default_agent_code) {
    const d = await c.env.DB.prepare("SELECT id FROM affiliates WHERE code = ? AND status = 'active'").bind(pre.default_agent_code).first<{ id: string }>();
    agentId = d?.id ?? null;
  }

  const mode = paymentMode(c.env);
  const order = {
    id: randomId("ord_"),
    number: orderNumber(),
    token: randomId("", 18),
    name: String(cu.name).trim(),
    email,
    phone: String(cu.phone).trim(),
    total_sen: total,
  };
  const stmts = [
    c.env.DB.prepare(
      `INSERT INTO orders (id, number, token, user_id, affiliate_id, email, name, phone, address1, address2, city, postcode, state,
        subtotal_sen, shipping_sen, total_sen, status, payment_provider, created_at, marketing_opt_in, agent_affiliate_id, delivery_method)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'pending', ?, ?, ?, ?, ?)`,
    ).bind(
      order.id,
      order.number,
      order.token,
      user?.id ?? null,
      affiliateId,
      email,
      order.name,
      order.phone,
      String(cu.address1).trim(),
      String(cu.address2 || "").trim() || null,
      String(cu.city).trim(),
      String(cu.postcode).trim(),
      String(cu.state).trim(),
      subtotal,
      shipping,
      total,
      mode,
      now(),
      b.marketingOptIn === true ? 1 : 0,
      agentId,
      delivery,
    ),
    ...lines.map((l) =>
      c.env.DB.prepare(
        "INSERT INTO order_items (order_id, product_id, name, size, qty, pieces, price_sen) VALUES (?,?,?,?,?,?,?)",
      ).bind(order.id, l.product_id, l.name, l.size, l.qty, l.pieces, l.price_sen),
    ),
  ];
  await c.env.DB.batch(stmts);

  const base = appUrl(c);
  if (mode === "chip") {
    try {
      const p = await createPurchase(c.env, order, lines, shipping, base);
      // bill_code holds the CHIP purchase id.
      await c.env.DB.prepare("UPDATE orders SET bill_code = ? WHERE id = ?").bind(p.purchaseId, order.id).run();
      return c.json({ orderId: order.id, token: order.token, redirectUrl: p.url });
    } catch (e) {
      console.error(e);
      await c.env.DB.prepare("UPDATE orders SET status='failed' WHERE id = ?").bind(order.id).run();
      return err(c, 502, "Payment gateway is not responding. Please try again.");
    }
  }
  return c.json({
    orderId: order.id,
    token: order.token,
    redirectUrl: `${base}/pay/demo/${order.id}?token=${order.token}`,
  });
});

async function loadOrder(c: C, id: string, token?: string | null) {
  const o = await c.env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first<Record<string, unknown>>();
  if (!o) return null;
  const user = c.get("user");
  const allowed = (token && safeEqual(String(o.token), token)) || (user && (user.is_admin || user.id === o.user_id));
  if (!allowed) return null;
  const { results: items } = await c.env.DB.prepare("SELECT name, size, qty, pieces, price_sen FROM order_items WHERE order_id = ?")
    .bind(id)
    .all();
  const { token: _t, ...rest } = o;
  const agent = await agentContact(c.env.DB, (o.agent_affiliate_id as string) || null);
  return { ...rest, items, agent };
}

/** Sends the order confirmation once, after an order is paid. */
async function confirmPaid(c: C, orderId: string) {
  if (!mailReady(c.env)) return;
  const o = await c.env.DB.prepare("SELECT * FROM orders WHERE id = ? AND confirm_email_at IS NULL AND status IN ('paid','shipped')")
    .bind(orderId)
    .first<Record<string, any>>();
  if (!o) return;
  const { results: items } = await c.env.DB.prepare("SELECT name, size, qty FROM order_items WHERE order_id = ?").bind(orderId).all<{ name: string; size: string; qty: number }>();
  const agent = await agentContact(c.env.DB, o.agent_affiliate_id);
  const ok = await sendMail(
    c.env,
    confirmMail({ email: o.email, name: o.name, number: o.number, total: rmText(o.total_sen), items: itemLines(items), link: `${appUrl(c)}/order/${o.id}?token=${o.token}`, post: o.delivery_method === "post" }, agent),
  );
  if (ok) await c.env.DB.prepare("UPDATE orders SET confirm_email_at = ? WHERE id = ?").bind(now(), orderId).run();
}
const afterPaid = (c: C, orderId: string) => c.executionCtx.waitUntil(confirmPaid(c, orderId).catch((e) => console.error(e)));

app.get("/orders/:id", async (c) => {
  const o = await loadOrder(c, c.req.param("id"), c.req.query("token"));
  if (!o) return err(c, 404, "Order not found");
  return c.json({ order: o });
});

// ---------- payments ----------
app.post("/payments/demo/:id/complete", async (c) => {
  if (paymentMode(c.env) !== "demo") return err(c, 403, "Demo payments are off.");
  const b = await c.req.json<{ token?: string; result?: string }>().catch(() => ({}) as never);
  const o = await c.env.DB.prepare("SELECT id, token, status FROM orders WHERE id = ?")
    .bind(c.req.param("id"))
    .first<{ id: string; token: string; status: string }>();
  if (!o || !b.token || !safeEqual(o.token, b.token)) return err(c, 404, "Order not found");
  if (b.result === "success") {
    await markOrderPaid(c.env.DB, o.id, "DEMO-" + randomId("", 6));
    afterPaid(c, o.id);
  }
  else await c.env.DB.prepare("UPDATE orders SET status='failed' WHERE id=? AND status='pending'").bind(o.id).run();
  return c.json({ ok: true });
});

async function settleChip(c: C, where: { orderId?: string; purchaseId?: string }) {
  const o = where.orderId
    ? await c.env.DB.prepare("SELECT id, number, bill_code, total_sen, status, token FROM orders WHERE id = ?").bind(where.orderId)
        .first<{ id: string; number: string; bill_code: string | null; total_sen: number; status: string; token: string }>()
    : await c.env.DB.prepare("SELECT id, number, bill_code, total_sen, status, token FROM orders WHERE bill_code = ?").bind(where.purchaseId)
        .first<{ id: string; number: string; bill_code: string | null; total_sen: number; status: string; token: string }>();
  if (!o || !o.bill_code || paymentMode(c.env) !== "chip") return o;
  if (o.status === "pending" || o.status === "failed") {
    const r = await checkPurchase(c.env, o.bill_code, o.number, o.total_sen);
    if (r.state === "paid") {
      await markOrderPaid(c.env.DB, o.id, r.ref);
      afterPaid(c, o.id);
    }
    else if (r.state === "failed")
      await c.env.DB.prepare("UPDATE orders SET status='failed' WHERE id=? AND status='pending'").bind(o.id).run();
  }
  return o;
}

// CHIP posts the purchase here server-to-server. We re-check with CHIP before trusting it.
app.post("/payments/chip/callback", async (c) => {
  const body = await c.req.json<{ id?: string }>().catch(() => ({}) as { id?: string });
  if (body.id) await settleChip(c, { purchaseId: String(body.id) });
  return c.text("OK");
});

// The buyer's browser comes back here after paying (or failing).
app.get("/payments/chip/return", async (c) => {
  const o = await settleChip(c, { orderId: c.req.query("order_id") || "" });
  if (!o) return c.redirect("/");
  return c.redirect(`/order/${o.id}?token=${o.token}`);
});

// ---------- account ----------
app.get("/account/orders", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, 401, "Please log in.");
  const { results } = await c.env.DB.prepare(
    "SELECT id, number, token, total_sen, status, created_at FROM orders WHERE user_id = ? OR email = ? ORDER BY created_at DESC LIMIT 50",
  )
    .bind(user.id, user.email)
    .all();
  return c.json({ orders: results });
});

// ---------- affiliate ----------
app.post("/affiliate/join", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, 401, "Please log in first.");
  const b = await c.req.json<{ phone?: string; share_contact?: boolean }>().catch(() => ({}) as { phone?: string; share_contact?: boolean });
  const phone = (b.phone || user.phone || "").trim();
  if (!phone) return err(c, 400, "Please add your phone number. Buyers use it to collect their hoodie from you.");
  if (b.share_contact !== true) return err(c, 400, "Please agree to share your phone and email with your buyers.");
  await c.env.DB.prepare("UPDATE users SET phone = ? WHERE id = ?").bind(phone.slice(0, 30), user.id).run();
  const existing = await c.env.DB.prepare("SELECT id FROM affiliates WHERE user_id = ?").bind(user.id).first();
  if (!existing) {
    for (let i = 0; i < 5; i++) {
      const r = await c.env.DB.prepare(
        "INSERT OR IGNORE INTO affiliates (id, user_id, code, status, created_at, share_contact) VALUES (?,?,?, 'active', ?, 1)",
      )
        .bind(randomId("aff_"), user.id, affiliateCode(user.name), now())
        .run();
      if (r.meta.changes) break;
    }
  } else {
    await c.env.DB.prepare("UPDATE affiliates SET share_contact = 1 WHERE user_id = ?").bind(user.id).run();
  }
  return c.json({ ok: true });
});

app.patch("/affiliate/me", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, 401, "Please log in.");
  const b = await c.req.json<{ payout_details?: string }>().catch(() => ({}) as never);
  await c.env.DB.prepare("UPDATE affiliates SET payout_details = ? WHERE user_id = ?")
    .bind((b.payout_details || "").slice(0, 300), user.id)
    .run();
  return c.json({ ok: true });
});

app.get("/affiliate/me", async (c) => {
  const user = requireUser(c);
  if (!user) return err(c, 401, "Please log in.");
  const aff = await c.env.DB.prepare("SELECT * FROM affiliates WHERE user_id = ?")
    .bind(user.id)
    .first<{ id: string; code: string; payout_details: string | null; created_at: number }>();
  if (!aff) return c.json({ affiliate: null });
  const s = await getSettings(c.env.DB);
  const [clicks, sales, comm, recent] = await c.env.DB.batch([
    c.env.DB.prepare("SELECT COUNT(*) AS n FROM clicks WHERE affiliate_id = ?").bind(aff.id),
    c.env.DB.prepare(
      "SELECT COUNT(*) AS orders, COALESCE(SUM(subtotal_sen),0) AS sales_sen FROM orders WHERE affiliate_id = ? AND status IN ('paid','shipped')",
    ).bind(aff.id),
    c.env.DB.prepare(
      "SELECT status, COALESCE(SUM(amount_sen),0) AS sen FROM commissions WHERE affiliate_id = ? GROUP BY status",
    ).bind(aff.id),
    // Affiliates see their sales, not the buyer's personal details.
    c.env.DB.prepare(
      `SELECT o.number, o.created_at, o.subtotal_sen, o.status, cm.amount_sen AS commission_sen, cm.status AS commission_status,
        (SELECT SUM(qty * pieces) FROM order_items oi WHERE oi.order_id = o.id) AS units
       FROM orders o LEFT JOIN commissions cm ON cm.order_id = o.id
       WHERE o.affiliate_id = ? AND o.status IN ('paid','shipped') ORDER BY o.created_at DESC LIMIT 50`,
    ).bind(aff.id),
  ]);
  const byStatus: Record<string, number> = {};
  for (const r of comm.results as { status: string; sen: number }[]) byStatus[r.status] = r.sen;
  // Buyers this affiliate hands hoodies to (they were told at checkout).
  const { results: handover } = await c.env.DB.prepare(
    `SELECT o.number, o.name, o.phone, o.status, o.created_at,
      (SELECT GROUP_CONCAT(size, ', ') FROM order_items oi WHERE oi.order_id = o.id) AS items,
      (SELECT SUM(qty * pieces) FROM order_items oi WHERE oi.order_id = o.id) AS units
     FROM orders o WHERE o.agent_affiliate_id = ? AND o.delivery_method = 'agent' AND o.status IN ('paid','shipped') ORDER BY o.created_at DESC LIMIT 200`,
  )
    .bind(aff.id)
    .all();
  const salesRow = sales.results[0] as { orders: number; sales_sen: number };
  return c.json({
    affiliate: aff,
    per_unit_sen: s.commission_per_unit_sen,
    referral_days: s.referral_days,
    stats: {
      clicks: (clicks.results[0] as { n: number }).n,
      orders: salesRow.orders,
      sales_sen: salesRow.sales_sen,
      pending_sen: byStatus.pending || 0,
      paid_sen: byStatus.paid || 0,
    },
    recent: recent.results,
    handover,
  });
});

// ---------- admin ----------
const admin = new Hono<{ Bindings: Env; Variables: Vars }>();
admin.use("*", async (c, next) => {
  const u = c.get("user");
  if (!u || !u.is_admin) return c.json({ error: "Admins only." }, 403);
  await next();
});

admin.get("/summary", async (c) => {
  const [rev, pend, affs, comm, daily] = await c.env.DB.batch([
    c.env.DB.prepare(
      "SELECT COUNT(*) AS orders, COALESCE(SUM(total_sen),0) AS revenue_sen FROM orders WHERE status IN ('paid','shipped')",
    ),
    c.env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'paid'"),
    c.env.DB.prepare("SELECT COUNT(*) AS n FROM affiliates"),
    c.env.DB.prepare("SELECT COALESCE(SUM(amount_sen),0) AS sen FROM commissions WHERE status = 'pending'"),
    c.env.DB.prepare(
      `SELECT date(paid_at/1000, 'unixepoch', '+8 hours') AS day, SUM(total_sen) AS sen, COUNT(*) AS n
       FROM orders WHERE status IN ('paid','shipped') AND paid_at > ? GROUP BY day ORDER BY day`,
    ).bind(now() - 30 * 864e5),
  ]);
  const r = rev.results[0] as { orders: number; revenue_sen: number };
  return c.json({
    orders: r.orders,
    revenue_sen: r.revenue_sen,
    to_ship: (pend.results[0] as { n: number }).n,
    affiliates: (affs.results[0] as { n: number }).n,
    commission_owed_sen: (comm.results[0] as { sen: number }).sen,
    daily: daily.results,
    paymentMode: paymentMode(c.env),
    units_sold: await unitsSold(c.env.DB),
  });
});

admin.get("/orders", async (c) => {
  const status = c.req.query("status");
  const q = status
    ? c.env.DB.prepare(
        `SELECT o.*, a.code AS affiliate_code FROM orders o LEFT JOIN affiliates a ON a.id = o.affiliate_id WHERE o.status = ? ORDER BY o.created_at DESC LIMIT 200`,
      ).bind(status)
    : c.env.DB.prepare(
        `SELECT o.*, a.code AS affiliate_code FROM orders o LEFT JOIN affiliates a ON a.id = o.affiliate_id ORDER BY o.created_at DESC LIMIT 200`,
      );
  const { results } = await q.all<Record<string, unknown>>();
  const ids = results.map((o) => o.id as string);
  let items: Record<string, unknown>[] = [];
  if (ids.length) {
    items = (
      await c.env.DB.prepare(
        `SELECT order_id, name, size, qty, pieces, price_sen FROM order_items WHERE order_id IN (${ids.map(() => "?").join(",")})`,
      )
        .bind(...ids)
        .all<Record<string, unknown>>()
    ).results;
  }
  return c.json({
    orders: results.map(({ token: _t, ...o }) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })),
  });
});

admin.patch("/orders/:id", async (c) => {
  const b = await c.req.json<{ status?: string }>();
  const allowed = ["shipped", "cancelled", "paid"];
  if (!b.status || !allowed.includes(b.status)) return err(c, 400, "Bad status");
  const id = c.req.param("id");
  await c.env.DB.prepare("UPDATE orders SET status = ? WHERE id = ? AND status != 'pending'").bind(b.status, id).run();
  if (b.status === "cancelled")
    await c.env.DB.prepare("UPDATE commissions SET status = 'void' WHERE order_id = ? AND status = 'pending'").bind(id).run();
  return c.json({ ok: true });
});

admin.get("/products", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM products ORDER BY sort, created_at").all();
  return c.json({ products: results.map(parseProduct) });
});

type ProductBody = {
  name?: string;
  slug?: string;
  tagline?: string;
  description?: string;
  price_sen?: number;
  compare_at_sen?: number | null;
  images?: string[];
  sizes?: string[];
  details?: [string, string][];
  colour_name?: string;
  colour_hex?: string;
  colours?: { name: string; hex: string; image?: string }[];
  active?: boolean;
  sort?: number;
};

admin.post("/products", async (c) => {
  const b = await c.req.json<ProductBody>();
  if (!b.name || !b.price_sen) return err(c, 400, "Name and price are required.");
  const slug = (b.slug || b.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const id = randomId("prd_");
  await c.env.DB.prepare(
    `INSERT INTO products (id, slug, name, tagline, description, price_sen, compare_at_sen, images, sizes, details, colour_name, colour_hex, active, sort, created_at, colours)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  )
    .bind(
      id,
      slug,
      b.name,
      b.tagline || "",
      b.description || "",
      Math.round(b.price_sen),
      b.compare_at_sen ?? null,
      JSON.stringify(b.images || []),
      JSON.stringify((b.sizes || ["S", "M", "L", "XL", "XXL"]).slice(0, 5)),
      JSON.stringify(b.details || []),
      b.colour_name || null,
      b.colour_hex || null,
      b.active === false ? 0 : 1,
      b.sort ?? 10,
      now(),
      JSON.stringify(b.colours || []),
    )
    .run();
  return c.json({ ok: true, id });
});

admin.patch("/products/:id", async (c) => {
  const b = await c.req.json<ProductBody>();
  const sets: string[] = [];
  const vals: unknown[] = [];
  const put = (col: string, v: unknown) => {
    sets.push(`${col} = ?`);
    vals.push(v);
  };
  if (b.name !== undefined) put("name", b.name);
  if (b.tagline !== undefined) put("tagline", b.tagline);
  if (b.description !== undefined) put("description", b.description);
  if (b.price_sen !== undefined) put("price_sen", Math.round(b.price_sen));
  if (b.compare_at_sen !== undefined) put("compare_at_sen", b.compare_at_sen);
  if (b.images !== undefined) put("images", JSON.stringify(b.images));
  if (b.sizes !== undefined) put("sizes", JSON.stringify(b.sizes.slice(0, 5)));
  if (b.details !== undefined) put("details", JSON.stringify(b.details));
  if (b.colour_name !== undefined) put("colour_name", b.colour_name);
  if (b.colour_hex !== undefined) put("colour_hex", b.colour_hex);
  if (b.colours !== undefined)
    put("colours", JSON.stringify(b.colours.filter((x) => x && x.name).slice(0, 12).map((x) => ({ name: String(x.name).slice(0, 30), hex: String(x.hex || "#591522").slice(0, 9), image: x.image ? String(x.image).slice(0, 300) : undefined }))));
  if (b.active !== undefined) put("active", b.active ? 1 : 0);
  if (b.sort !== undefined) put("sort", b.sort);
  if (!sets.length) return c.json({ ok: true });
  await c.env.DB.prepare(`UPDATE products SET ${sets.join(", ")} WHERE id = ?`)
    .bind(...vals, c.req.param("id"))
    .run();
  return c.json({ ok: true });
});

admin.get("/affiliates", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT a.id, a.code, a.status, a.payout_details, a.share_contact, a.created_at, u.name, u.email, u.phone,
      (SELECT COUNT(*) FROM clicks k WHERE k.affiliate_id = a.id) AS clicks,
      (SELECT COUNT(*) FROM orders o WHERE o.affiliate_id = a.id AND o.status IN ('paid','shipped')) AS orders,
      (SELECT COALESCE(SUM(subtotal_sen),0) FROM orders o WHERE o.affiliate_id = a.id AND o.status IN ('paid','shipped')) AS sales_sen,
      (SELECT COALESCE(SUM(amount_sen),0) FROM commissions m WHERE m.affiliate_id = a.id AND m.status = 'pending') AS pending_sen,
      (SELECT COALESCE(SUM(amount_sen),0) FROM commissions m WHERE m.affiliate_id = a.id AND m.status = 'paid') AS paid_sen
     FROM affiliates a JOIN users u ON u.id = a.user_id ORDER BY sales_sen DESC`,
  ).all();
  return c.json({ affiliates: results });
});

// Records that the shop owner has paid an affiliate outside the app (e.g. bank transfer).
admin.post("/affiliates/:id/mark-paid", async (c) => {
  const r = await c.env.DB.prepare(
    "UPDATE commissions SET status = 'paid', paid_at = ? WHERE affiliate_id = ? AND status = 'pending'",
  )
    .bind(now(), c.req.param("id"))
    .run();
  return c.json({ ok: true, updated: r.meta.changes });
});

admin.patch("/affiliates/:id", async (c) => {
  const b = await c.req.json<{ status?: string }>();
  if (b.status !== "active" && b.status !== "suspended") return err(c, 400, "Bad status");
  await c.env.DB.prepare("UPDATE affiliates SET status = ? WHERE id = ?").bind(b.status, c.req.param("id")).run();
  return c.json({ ok: true });
});

// Buyer list for follow-up. Only people who ticked the offers box may get marketing.
admin.get("/buyers.csv", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT email,
       (SELECT name FROM orders o2 WHERE o2.email = o.email ORDER BY created_at DESC LIMIT 1) AS name,
       (SELECT phone FROM orders o2 WHERE o2.email = o.email ORDER BY created_at DESC LIMIT 1) AS phone,
       (SELECT address1 || COALESCE(', ' || address2, '') || ', ' || postcode || ' ' || city || ', ' || state FROM orders o2 WHERE o2.email = o.email ORDER BY created_at DESC LIMIT 1) AS address,
       MAX(marketing_opt_in) AS opted_in,
       (SELECT delivery_method FROM orders o2 WHERE o2.email = o.email ORDER BY created_at DESC LIMIT 1) AS delivery,
       SUM(CASE WHEN status IN ('paid','shipped') THEN 1 ELSE 0 END) AS paid_orders,
       MAX(created_at) AS last_order
     FROM orders o GROUP BY email ORDER BY last_order DESC`,
  ).all<Record<string, string | number | null>>();
  const cols = ["name", "email", "phone", "address", "delivery", "opted_in", "paid_orders", "last_order"];
  const esc = (v: unknown) => {
    let t = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@]/.test(t)) t = "'" + t; // stop spreadsheet formulas
    return `"${t.replace(/"/g, '""')}"`;
  };
  const rows = results.map((r) =>
    cols
      .map((k) => (k === "opted_in" ? (r[k] ? "yes" : "no") : k === "delivery" ? (r[k] === "post" ? "Pos" : "Agent") : k === "last_order" ? new Date(Number(r[k])).toISOString().slice(0, 10) : r[k]))
      .map(esc)
      .join(","),
  );
  return new Response([cols.join(","), ...rows].join("\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="buyers.csv"' },
  });
});

admin.get("/settings", async (c) => c.json({ settings: await getSettings(c.env.DB), mailReady: mailReady(c.env), googleAuth: !!c.env.GOOGLE_CLIENT_ID }));

// "Your hoodie has arrived" email to every paid buyer, with their agent's contact.
admin.post("/notify-arrived", async (c) => {
  const b = await c.req.json<{ send?: boolean; resend?: boolean }>().catch(() => ({}) as { send?: boolean; resend?: boolean });
  const { results: orders } = await c.env.DB.prepare(
    `SELECT * FROM orders WHERE status IN ('paid','shipped') ${b.resend ? "" : "AND arrived_email_at IS NULL"} ORDER BY created_at`,
  ).all<Record<string, any>>();
  if (!b.send) return c.json({ count: orders.length, mailReady: mailReady(c.env) });
  if (!mailReady(c.env)) return err(c, 400, "Email is not set up yet.");
  const { results: allItems } = await c.env.DB.prepare(
    "SELECT oi.order_id, oi.name, oi.size, oi.qty FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status IN ('paid','shipped')",
  ).all<{ order_id: string; name: string; size: string; qty: number }>();
  const agents = new Map<string, Awaited<ReturnType<typeof agentContact>>>();
  const mails = [];
  for (const o of orders) {
    const items = allItems.filter((i) => i.order_id === o.id);
    const key = o.agent_affiliate_id || "";
    if (!agents.has(key)) agents.set(key, await agentContact(c.env.DB, o.agent_affiliate_id));
    mails.push(arrivedMail({ email: o.email, name: o.name, number: o.number, items: itemLines(items), link: `${appUrl(c)}/order/${o.id}?token=${o.token}`, post: o.delivery_method === "post" }, agents.get(key) ?? null));
  }
  const sent = await sendBatch(c.env, mails);
  if (sent === mails.length && orders.length)
    await c.env.DB.batch(orders.map((o) => c.env.DB.prepare("UPDATE orders SET arrived_email_at = ? WHERE id = ?").bind(now(), o.id)));
  return c.json({ count: orders.length, sent });
});

admin.patch("/settings", async (c) => {
  const b = await c.req.json<Record<string, number | string | unknown[]>>();
  const numKeys = ["commission_per_unit_sen", "shipping_sen", "free_shipping_min_sen", "referral_days", "preorder_enabled", "preorder_target", "preorder_close_at", "social_proof_enabled", "postage_sen"];
  const textKeys = ["preorder_delivery_text", "delivery_note", "default_agent_code"];
  const upsert = (k: string, v: string) =>
    c.env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, v);
  const packStmts: D1PreparedStatement[] = [];
  if (Array.isArray(b.packages)) {
    const clean = (b.packages as unknown as { id?: string; name?: string; pieces?: number; price_sen?: number; flexible?: boolean }[])
      .filter((p) => p && p.name && Number(p.pieces) > 0 && Number(p.price_sen) > 0)
      .slice(0, 6)
      .map((p, i) => ({
        id: String(p.id || p.name).toLowerCase().replace(/[^a-z0-9]+/g, "-") || `pack-${i}`,
        name: String(p.name).slice(0, 30),
        pieces: Math.min(20, Math.floor(Number(p.pieces))),
        price_sen: Math.round(Number(p.price_sen)),
        flexible: !!p.flexible,
      }));
    if (clean.length) packStmts.push(upsert("packages", JSON.stringify(clean)));
  }
  const stmts = [
    ...packStmts,
    ...numKeys.filter((k) => typeof b[k] === "number" && (b[k] as number) >= 0).map((k) => upsert(k, String(Math.round(b[k] as number)))),
    ...textKeys.filter((k) => typeof b[k] === "string").map((k) => upsert(k, (b[k] as string).slice(0, 2000))),
  ];
  if (stmts.length) await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

app.route("/admin", admin);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((e, c) => {
  console.error(e);
  return c.json({ error: "Something went wrong." }, 500);
});

export default app;
