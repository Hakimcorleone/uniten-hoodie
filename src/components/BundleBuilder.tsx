import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { Product } from "../lib/api";
import type { Pack } from "../lib/store";
import { useStore } from "../lib/store";
import { useConfig } from "../lib/useConfig";
import { rm, rm2 } from "../lib/format";

/** Package cards (Solo / Duo / Squad), then one size picker per piece, then add to bag. */
export default function BundleBuilder({ product }: { product: Product }) {
  const cfg = useConfig();
  const { add } = useStore();
  const packs: Pack[] = cfg?.packages?.length ? cfg.packages : [{ id: "single", name: "Solo", pieces: 1, price_sen: product.price_sen }];
  const [packId, setPackId] = useState(packs[0].id);
  const pack = packs.find((p) => p.id === packId) || packs[0];
  const [sizes, setSizes] = useState<string[]>([""]);
  const [added, setAdded] = useState(false);
  const [missing, setMissing] = useState(false);
  const closed = !!cfg?.preorder?.closed;
  const normal = product.compare_at_sen;

  useEffect(() => {
    setSizes((s) => Array.from({ length: pack.pieces }, (_, i) => s[i] || ""));
    setMissing(false);
  }, [pack.pieces]);

  return (
    <div>
      <p className="text-sm font-semibold mb-3">Choose your pack</p>
      <div className="grid grid-cols-3 gap-2">
        {packs.map((p) => {
          const on = p.id === pack.id;
          const per = p.price_sen / p.pieces;
          const save = normal ? normal * p.pieces - p.price_sen : 0;
          return (
            <button
              key={p.id}
              onClick={() => setPackId(p.id)}
              className={`relative text-left rounded-2xl border-2 p-3 md:p-4 transition-all ${
                on ? "border-burgundy bg-burgundy text-ivory shadow-lg -translate-y-0.5" : "border-black/10 bg-white hover:border-black/30"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-widest opacity-70">{p.name}</p>
              <p className="display text-2xl md:text-3xl mt-1">{p.pieces} pc{p.pieces > 1 ? "s" : ""}</p>
              <p className="mt-2 font-bold">{rm(p.price_sen)}</p>
              <p className={`text-[11px] ${on ? "text-ivory/70" : "text-neutral-500"}`}>{rm2(per)}/pc</p>
              {save > 0 && (
                <p className={`text-[11px] font-semibold mt-1 ${on ? "text-ivory" : "text-burgundy"}`}>Save {rm(save)}</p>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-between mb-3">
        <p className="text-sm font-semibold">{pack.pieces > 1 ? "Pick a size for each piece" : "Size"}</p>
        <p className="text-xs text-neutral-500">Relaxed fit. Size down for a closer fit.</p>
      </div>
      <div className="space-y-2">
        {sizes.map((val, i) => (
          <div key={i} className="flex items-center gap-3">
            {pack.pieces > 1 && <span className="w-14 shrink-0 text-xs font-semibold text-neutral-500">Piece {i + 1}</span>}
            <div className="grid grid-cols-5 gap-2 flex-1">
              {product.sizes.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setSizes((arr) => arr.map((x, k) => (k === i ? s : x)));
                    setMissing(false);
                  }}
                  className={`h-11 rounded-xl text-sm font-semibold border transition-all ${
                    val === s ? "bg-burgundy text-ivory border-burgundy" : "border-black/15 hover:border-black/50 bg-white"
                  } ${missing && !val ? "ring-2 ring-burgundy/40" : ""}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {missing && <p className="mt-2 text-sm text-burgundy">Please pick a size for every piece.</p>}

      <button
        className="btn btn-dark w-full mt-6"
        disabled={closed}
        onClick={() => {
          if (sizes.some((s) => !s)) return setMissing(true);
          add(product, pack.id === "single" ? null : pack, sizes);
          setAdded(true);
          setTimeout(() => setAdded(false), 1800);
        }}
      >
        {closed ? "Pre-order closed" : added ? <><Check size={16} /> Added to bag</> : `${cfg?.preorder ? "Pre-order" : "Add to bag"} ${pack.name} · ${rm(pack.price_sen)}`}
      </button>
    </div>
  );
}
