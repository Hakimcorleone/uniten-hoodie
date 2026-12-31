import { useEffect, useState } from "react";
import type { Preorder } from "../lib/useConfig";
import { closeDate } from "../lib/useConfig";

function left(ms: number) {
  const d = Math.max(0, ms - Date.now());
  return { d: Math.floor(d / 864e5), h: Math.floor((d % 864e5) / 36e5), m: Math.floor((d % 36e5) / 6e4), s: Math.floor((d % 6e4) / 1e3) };
}

export default function PreorderBar({ p, dark, compact }: { p: Preorder; dark?: boolean; compact?: boolean }) {
  const [t, setT] = useState(() => left(p.close_at));
  useEffect(() => {
    const i = setInterval(() => setT(left(p.close_at)), 1000);
    return () => clearInterval(i);
  }, [p.close_at]);
  const pct = Math.min(100, (p.sold / Math.max(1, p.target)) * 100);
  const muted = dark ? "text-ivory/60" : "text-neutral-500";
  const box = dark ? "bg-white/5 border-ivory/15" : "bg-white border-black/10";

  return (
    <div className={`rounded-2xl border p-4 md:p-5 ${box}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">
          <span className="text-2xl font-bold tabular-nums">{p.sold}</span>
          <span className={muted}>/{p.target}</span> pre-ordered
        </p>
        <span className={`text-[11px] font-semibold uppercase tracking-widest rounded-full px-2.5 py-1 ${dark ? "bg-ivory text-burgundy-900" : "bg-burgundy text-ivory"}`}>
          {p.closed ? "Closed" : "Pre-order"}
        </span>
      </div>
      <div className={`mt-3 h-2 rounded-full overflow-hidden ${dark ? "bg-white/10" : "bg-black/5"}`}>
        <div className={`h-full rounded-full transition-all duration-1000 ${dark ? "bg-ivory" : "bg-burgundy"}`} style={{ width: `${Math.max(pct, 2)}%` }} />
      </div>
      {!p.closed ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex gap-2 tabular-nums">
            {[
              [t.d, "days"],
              [t.h, "hrs"],
              [t.m, "min"],
              ...(compact ? [] : [[t.s, "sec"]]),
            ].map(([v, l]) => (
              <div key={l as string} className={`rounded-xl px-2.5 py-1.5 text-center min-w-12 ${dark ? "bg-white/10" : "bg-paper"}`}>
                <p className="text-lg font-bold leading-none">{String(v).padStart(2, "0")}</p>
                <p className={`text-[10px] uppercase tracking-wider mt-1 ${muted}`}>{l}</p>
              </div>
            ))}
          </div>
          <p className={`text-xs text-right ${muted}`}>Closes<br /><span className="font-semibold">{closeDate(p.close_at)}</span></p>
        </div>
      ) : (
        <p className={`mt-3 text-sm ${muted}`}>Pre-order closed on {closeDate(p.close_at)}.</p>
      )}
      {!compact && (
        <p className={`mt-3 text-xs ${muted}`}>
          Estimated delivery: <span className="font-semibold">{p.delivery_text || "To be confirmed"}</span>. You pay now at checkout.
        </p>
      )}
    </div>
  );
}
