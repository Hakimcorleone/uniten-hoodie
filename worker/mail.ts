import type { Env } from "./lib";

export type Mail = { to: string; subject: string; html: string; text: string };

export const mailReady = (env: Env) => !!env.RESEND_API_KEY;
const from = (env: Env) => env.MAIL_FROM || "UNITEN Hoodie <support@warteltrading.my>";

/** Sends through Resend. Returns false (and sends nothing) when email isn't set up yet. */
export async function sendMail(env: Env, m: Mail) {
  if (!mailReady(env)) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: from(env), to: [m.to], subject: m.subject, html: m.html, text: m.text }),
  });
  if (!r.ok) console.error("mail failed", r.status, await r.text());
  return r.ok;
}

/** Up to 100 mails per call, so a big blast stays within Worker request limits. */
export async function sendBatch(env: Env, mails: Mail[]) {
  if (!mailReady(env)) return 0;
  let sent = 0;
  for (let i = 0; i < mails.length; i += 100) {
    const chunk = mails.slice(i, i + 100).map((m) => ({ from: from(env), to: [m.to], subject: m.subject, html: m.html, text: m.text }));
    const r = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(chunk),
    });
    if (r.ok) sent += chunk.length;
    else console.error("batch failed", r.status, await r.text());
  }
  return sent;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type Agent = { name: string; phone: string | null; email: string } | null;

function agentBlock(a: Agent) {
  if (!a) return { html: "<p>We will message you with your collection agent's contact soon.</p>", text: "We will message you with your collection agent's contact soon." };
  const line = [a.name, a.phone, a.email].filter(Boolean).join(" · ");
  return {
    html: `<p><b>Your collection agent</b><br>${esc(a.name)}${a.phone ? `<br>Phone / WhatsApp: ${esc(a.phone)}` : ""}<br>Email: ${esc(a.email)}</p>`,
    text: `Your collection agent: ${line}`,
  };
}

function wrap(title: string, body: string) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1c0e11">
  <div style="background:#591522;color:#F1E4C8;padding:20px 24px;border-radius:12px 12px 0 0;font-size:20px;font-weight:bold">UNITEN Hoodie</div>
  <div style="border:1px solid #eadfcd;border-top:0;padding:24px;border-radius:0 0 12px 12px">
  <h2 style="margin:0 0 12px">${esc(title)}</h2>${body}</div></div>`;
}

const postBlock = {
  html: "<p><b>Delivery by Pos</b><br>We will post your parcel to your address once the hoodies arrive.</p>",
  text: "Delivery by Pos: we will post your parcel to your address once the hoodies arrive.",
};

export function confirmMail(o: { email: string; name: string; number: string; total: string; items: string[]; link: string; post?: boolean }, a: Agent): Mail {
  const ab = o.post ? postBlock : agentBlock(a);
  const list = o.items.map((i) => `<li>${esc(i)}</li>`).join("");
  return {
    to: o.email,
    subject: `Order ${o.number} confirmed`,
    html: wrap(`Thanks, ${o.name.split(" ")[0]}!`, `<p>Your pre-order <b>${esc(o.number)}</b> is paid (${esc(o.total)}).</p><ul>${list}</ul>${ab.html}<p>${o.post ? "We'll email you when your parcel is posted." : "Delivery is free. Collect your hoodie from your agent (student UNITEN) once it arrives. We'll email you when it does."}</p><p><a href="${o.link}">View your order</a></p>`),
    text: `Order ${o.number} is paid (${o.total}).\n${o.items.join("\n")}\n${ab.text}\nCollect from your agent (student UNITEN) once it arrives. View: ${o.link}`,
  };
}

export function arrivedMail(o: { email: string; name: string; number: string; items: string[]; link: string; post?: boolean }, a: Agent): Mail {
  const ab = o.post ? postBlock : agentBlock(a);
  const lead = o.post ? "has arrived and will be posted to you soon." : "is ready to collect.";
  const tail = o.post ? "We'll post it to the address you gave us." : "Please contact your agent to arrange collection.";
  return {
    to: o.email,
    subject: `Your UNITEN hoodie has arrived (${o.number})`,
    html: wrap("Your hoodie has arrived", `<p>Hi ${esc(o.name.split(" ")[0])}, your order <b>${esc(o.number)}</b> ${lead}</p><ul>${o.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>${ab.html}<p>${tail}</p><p><a href="${o.link}">View your order</a></p>`),
    text: `Your order ${o.number} ${lead}\n${o.items.join("\n")}\n${ab.text}\nView: ${o.link}`,
  };
}
