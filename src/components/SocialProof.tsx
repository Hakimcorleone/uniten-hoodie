import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { ShoppingBag } from "lucide-react";
import { api } from "../lib/api";

type Item = { pack: string; pieces: number; colours: string[]; ago_ms: number };

const ago = (ms: number) => {
  const m = Math.round(ms / 6e4);
  if (m < 2) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d > 1 ? "s" : ""} ago`;
};

/** Shows real recent paid orders, one at a time. Shows nothing when there are none. */
export default function SocialProof() {
  const { pathname } = useLocation();
  const [items, setItems] = useState<Item[]>([]);
  const [i, setI] = useState(-1);
  const [show, setShow] = useState(false);
  const hidden = pathname.startsWith("/admin") || pathname.startsWith("/pay") || pathname.startsWith("/checkout");

  useEffect(() => {
    api<{ items: Item[] }>("/recent-purchases").then((r) => setItems(r.items)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!items.length || hidden) return;
    let k = -1;
    const cycle = () => {
      k = (k + 1) % items.length;
      setI(k);
      setShow(true);
      setTimeout(() => setShow(false), 5000);
    };
    const first = setTimeout(cycle, 6000);
    const loop = setInterval(cycle, 18000);
    return () => {
      clearTimeout(first);
      clearInterval(loop);
    };
  }, [items, hidden]);

  if (!items.length || i < 0 || hidden) return null;
  const it = items[i];
  const what = it.pieces > 1 ? `a ${it.pack} pack (${it.pieces} hoodies)` : "1 hoodie";
  const colour = it.colours.length ? ` in ${it.colours.join(" & ")}` : "";
  return (
    <div
      className={`fixed bottom-4 left-4 z-40 max-w-xs rounded-2xl bg-white shadow-xl border border-black/5 p-3 pr-4 flex items-center gap-3 transition-all duration-500 ${
        show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
      }`}
      role="status"
    >
      <div className="w-10 h-10 rounded-xl bg-burgundy text-ivory grid place-items-center shrink-0">
        <ShoppingBag size={18} />
      </div>
      <div className="text-sm leading-snug">
        <p>
          Someone pre-ordered <b>{what}</b>
          {colour}
        </p>
        <p className="text-xs text-neutral-500">{ago(it.ago_ms)}</p>
      </div>
    </div>
  );
}
