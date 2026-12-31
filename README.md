# UNITEN Hoodie shop

Online shop for the UNITEN Varsity Hoodie, with an affiliate program and FPX/card payment.

- **Frontend:** React + Vite + Tailwind, scroll animations with GSAP ScrollTrigger and Lenis.
- **Backend:** Cloudflare Worker (Hono) at `/api/*`, data in Cloudflare D1.
- **Payment:** ToyyibPay (FPX + card). Starts in **demo mode** with a fake payment page. No real money moves until you switch it on.

## Pages

| Page | What it does |
| --- | --- |
| `/` | Animated home: hero, 360° turn (front to back), detail zoom, campus scroll, buy block, affiliate call |
| `/shop`, `/product/:slug` | Product list and product page with zoom gallery and size picker |
| `/checkout` | Guest or logged-in checkout, server works out the price and delivery |
| `/order/:id` | Order status (checks payment by itself) |
| `/register`, `/login`, `/account` | Account, my orders, affiliate dashboard (link, clicks, sales, commission) |
| `/affiliate` | Affiliate program page |
| `/admin` | Sales overview, orders (mark shipped/cancel), affiliates (owed/paid, mark paid), products, settings |

## How the affiliate system works

1. Any registered user taps **Get my affiliate link** and gets a code, e.g. `AINA7WX`.
2. Their link is `https://<site>/?ref=AINA7WX`. A click sets a cookie for 30 days (change in admin settings).
3. When a buyer pays, the order is linked to that affiliate and a commission is recorded (10% of the item subtotal, change in admin settings).
4. Self-referral does not count. Cancelled orders void the commission.
5. Admin pays affiliates outside the app (bank transfer / DuitNow) and taps **Mark as paid** to record it.

## Swap or add hoodie photos

Put files in `public/products/` and either keep the same names
(`hoodie-front.webp`, `hoodie-back.webp`, `hoodie-front.jpg`) or edit the image links in **Admin → Products**.
Cut-out images (transparent background) look best for the home page animations.

## Run locally

```bash
npm install
npx wrangler d1 migrations apply uniten-hoodie --local
echo "ADMIN_EMAILS=you@example.com" > .dev.vars
npm run build && npx wrangler dev   # http://localhost:8787
```

## Deploy to Cloudflare

```bash
npx wrangler d1 create uniten-hoodie        # copy the id into wrangler.jsonc
npx wrangler d1 migrations apply uniten-hoodie --remote
npx wrangler secret put ADMIN_EMAILS         # your email, gets admin access
npm run deploy
```

## Switch on real payments (do this only when ready)

1. Make a ToyyibPay account, create a Category, copy your **User Secret Key** and **Category Code**.
   Test first on the sandbox (`https://dev.toyyibpay.com`).
2. `npx wrangler secret put TOYYIBPAY_SECRET_KEY` and `npx wrangler secret put TOYYIBPAY_CATEGORY_CODE`
3. In `wrangler.jsonc` set `PAYMENT_MODE` to `toyyibpay`. Keep `TOYYIBPAY_BASE_URL` on the sandbox to test.
4. When tests pass, change `TOYYIBPAY_BASE_URL` to `https://toyyibpay.com` with your live keys and deploy.

Payment is confirmed by asking ToyyibPay directly (`getBillTransactions`), so a fake callback can't mark an order paid.
