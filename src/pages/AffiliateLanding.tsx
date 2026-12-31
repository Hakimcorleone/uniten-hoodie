import { Link } from "react-router";
import { useStore } from "../lib/store";
import { useConfig } from "../lib/useConfig";
import { rm } from "../lib/format";

export default function AffiliateLanding() {
  const { me } = useStore();
  const per = rm(useConfig()?.commission_per_unit_sen ?? 1000);
  return (
    <div>
      <section className="relative bg-burgundy-900 text-ivory pt-36 pb-24 overflow-hidden grain">
        <img src="/products/hoodie-front.webp" alt="" className="absolute -right-20 md:right-10 top-24 w-[70vw] md:w-[38vw] max-w-[560px] opacity-90 rotate-6 float drop-shadow-[0_40px_60px_rgba(0,0,0,.5)]" />
        <div className="relative mx-auto max-w-7xl px-5 md:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-ivory/60 fade-up">Affiliate program</p>
          <h1 className="display text-7xl md:text-9xl mt-4 fade-up">Share.<br />Earn.<br />Repeat.</h1>
          <p className="mt-6 max-w-md text-ivory/75 fade-up">Get {per} for every hoodie sold through your link. Free to join. Track clicks, sales and commission in your dashboard.</p>
          <Link to={me.user ? "/account" : "/register?next=/account"} className="btn btn-ivory mt-10 fade-up">
            {me.user ? "Go to my dashboard" : "Join free"}
          </Link>
        </div>
      </section>
      <section className="py-24 mx-auto max-w-7xl px-5 md:px-8 grid md:grid-cols-3 gap-4">
        {[
          ["Your own link", "You get a link like uniten-hoodie/?ref=YOURCODE. Share it anywhere."],
          ["Tracked for 30 days", "If your friend clicks today and buys next week, the sale is still yours."],
          ["Paid on real sales", "Commission counts only when the order is paid. You can see each one."],
        ].map(([t, d]) => (
          <div key={t} className="card p-8">
            <p className="display text-3xl text-burgundy-900">{t}</p>
            <p className="mt-3 text-neutral-600 text-sm">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
