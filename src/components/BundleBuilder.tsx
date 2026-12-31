import { useEffect, useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import type { Product } from "../lib/api";
import type { Pack } from "../lib/store";
import { packPrice } from "../lib/store";
import { useStore } from "../lib/store";
import { useConfig } from "../lib/useConfig";
import { rm, rm2 } from "../lib/format";
import { useTheme, setThemeFromColour, themeFromColour } from "../lib/theme";

/** Package cards (Solo / Duo / Squad), then one size picker per piece, then add to bag. */
export default function BundleBuilder({ product, onColour }: { product: Product; onColour?: (name: string) => void }) {
  const cfg = useConfig();
  const { add } = useStore();
  const packs: Pack[] = cfg?.packages?.length ? cfg.packages : [{ id: "single", name: "Solo", pieces: 1, price_sen: product.price_sen }];
  const [packId, setPackId] = useState(packs[0].id);
  const pack = packs.find((p) => p.id === packId) || packs[0];
  const [count, setCount] = useState(pack.pieces);
  const n = pack.flexible ? Math.max(pack.pieces, count) : pack.pieces;
  const total = packPrice(pack, n);
  const colourOpts = product.colours?.length
    ? product.colours
    : [{ name: product.colour_name || "Default", hex: product.colour_hex || "#591522", image: product.images[0] }];
  const [sizes, setSizes] = useState<string[]>([""]);
  const theme = useTheme();
  const themeColour = (colourOpts.find((c) => themeFromColour(c.name) === theme) || colourOpts[0]).name;
  const [colours, setColours] = useState<string[]>([themeColour]);
  const [added, setAdded] = useState(false);
  const [missing, setMissing] = useState(false);
  const closed = !!cfg?.preorder?.closed;
  const normal = product.compare_at_sen;

  useEffect(() => setCount(pack.pieces), [pack.id]);
  // When the site colour changes, pieces that were all one colour follow it. Mixed picks stay as they are.
  useEffect(() => {
    setColours((c) => (c.every((x) => x === c[0]) ? c.map(() => themeColour) : c));
  }, [themeColour]);
  useEffect(() => {
    setSizes((s) => Array.from({ length: n }, (_, i) => s[i] || ""));
    setColours((c) => Array.from({ length: n }, (_, i) => c[i] || c[0] || colourOpts[0].name));
    setMissing(false);
  }, [n]);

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
              <p className="display text-2xl md:text-3xl mt-1">{p.pieces}{p.flexible ? "+" : ""} pc{p.pieces > 1 ? "s" : ""}</p>
              <p className="mt-2 font-bold">{p.flexible ? `from ${rm(p.price_sen)}` : rm(p.price_sen)}</p>
              <p className={`text-[11px] ${on ? "text-ivory/70" : "text-neutral-500"}`}>{rm2(per)}/pc</p>
              {save > 0 && (
                <p className={`text-[11px] font-semibold mt-1 ${on ? "text-ivory" : "text-burgundy"}`}>Save {rm(save)}</p>
              )}
            </button>
          );
        })}
      </div>

      {pack.flexible && (
        <div className="mt-5 flex items-center justify-between rounded-2xl bg-white border border-black/10 p-3">
          <div>
            <p className="text-sm font-semibold">How many pieces?</p>
            <p className="text-xs text-neutral-500">{pack.pieces} or more at {rm2(pack.price_sen / pack.pieces)} each</p>
          </div>
          <div className="flex items-center border border-black/15 rounded-full">
            <button className="p-2.5 disabled:opacity-30" disabled={n <= pack.pieces} onClick={() => setCount(n - 1)} aria-label="Fewer pieces"><Minus size={16} /></button>
            <span className="w-8 text-center font-bold tabular-nums">{n}</span>
            <button className="p-2.5 disabled:opacity-30" disabled={n >= 50} onClick={() => setCount(n + 1)} aria-label="More pieces"><Plus size={16} /></button>
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between mb-3">
        <p className="text-sm font-semibold">{n > 1 ? "Pick colour and size for each piece" : "Colour and size"}</p>
        <p className="text-xs text-neutral-500">Relaxed fit. Size down for a closer fit.</p>
      </div>
      <div className="space-y-3">
        {sizes.map((val, i) => (
          <div key={i} className={n > 1 ? "rounded-2xl border border-black/10 bg-white/60 p-3" : ""}>
            <div className="flex items-center gap-3 mb-2">
              {n > 1 && <span className="text-xs font-semibold text-neutral-500">Piece {i + 1}</span>}
              <div className="flex items-center gap-2">
                {colourOpts.map((c) => {
                  const on = colours[i] === c.name;
                  return (
                    <button
                      key={c.name}
                      title={c.name}
                      aria-label={c.name}
                      onClick={() => {
                        setColours((arr) => arr.map((x, k) => (k === i ? c.name : x)));
                        onColour?.(c.name);
                        setThemeFromColour(c.name);
                      }}
                      className={`w-7 h-7 rounded-full border-2 transition-all ${on ? "border-ink scale-110" : "border-white shadow ring-1 ring-black/10"}`}
                      style={{ background: c.hex }}
                    />
                  );
                })}
                <span className="text-xs text-neutral-600 ml-1">{colours[i]}</span>
              </div>
            </div>
            <div className="grid grid-cols-5 gap-2">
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
          add(product, pack.id === "single" ? null : pack, sizes, colours);
          setAdded(true);
          setTimeout(() => setAdded(false), 1800);
        }}
      >
        {closed ? "Pre-order closed" : added ? <><Check size={16} /> Added to bag</> : `${cfg?.preorder ? "Pre-order" : "Add to bag"} ${pack.name}${pack.flexible ? ` (${n} pcs)` : ""} · ${rm(total)}`}
      </button>
    </div>
  );
}
