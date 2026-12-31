import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { Check, ChevronDown, Truck, ShieldCheck, RotateCcw } from "lucide-react";
import { useProduct } from "../lib/useProducts";
import { useStore } from "../lib/store";
import SizePicker from "../components/SizePicker";
import { rm } from "../lib/format";
import { useConfig } from "../lib/useConfig";
import PreorderBar from "../components/PreorderBar";

export default function ProductPage() {
  const { slug = "" } = useParams();
  const product = useProduct(slug);
  const { add } = useStore();
  const pre = useConfig()?.preorder;
  const [img, setImg] = useState(0);
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [needSize, setNeedSize] = useState(false);

  useEffect(() => setImg(0), [slug]);

  if (product === null) return <div className="pt-40 text-center">Product not found.</div>;
  if (!product) return <div className="pt-40 pb-40 text-center text-neutral-400">Loading…</div>;

  return (
    <div className="pt-24 pb-24 mx-auto max-w-7xl px-5 md:px-8">
      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-10 lg:gap-16">
        <div className="lg:sticky lg:top-24 self-start">
          <ZoomImage src={product.images[img]} alt={product.name} />
          <div className="mt-4 grid grid-cols-4 gap-3">
            {product.images.map((s, i) => (
              <button
                key={s}
                onClick={() => setImg(i)}
                className={`aspect-square rounded-2xl bg-[#ece4d6] overflow-hidden border-2 transition ${i === img ? "border-burgundy" : "border-transparent hover:border-black/20"}`}
              >
                <img src={s} alt="" className="w-full h-full object-contain p-2" />
              </button>
            ))}
          </div>
        </div>

        <div className="fade-up">
          <p className="text-xs uppercase tracking-[0.3em] text-burgundy/70">{product.colour_name} / Ivory</p>
          <h1 className="display text-5xl md:text-7xl text-burgundy-900 mt-3">{product.name}</h1>
          <p className="mt-3 text-neutral-600">{product.tagline}</p>
          <div className="mt-5 flex items-baseline gap-3">
            <p className="text-3xl font-semibold">{rm(product.price_sen)}</p>
            {product.compare_at_sen && <p className="text-lg text-neutral-400 line-through">{rm(product.compare_at_sen)}</p>}
            {product.compare_at_sen && pre && <span className="text-xs font-semibold rounded-full bg-burgundy/10 text-burgundy px-2.5 py-1">Launch price</span>}
          </div>

          {pre && <div className="mt-6"><PreorderBar p={pre} /></div>}

          <div className="mt-8 flex items-center justify-between mb-3">
            <p className="text-sm font-semibold">Size</p>
            <p className="text-xs text-neutral-500">Relaxed fit. Size down for a closer fit.</p>
          </div>
          <SizePicker sizes={product.sizes} value={size} onChange={(s) => { setSize(s); setNeedSize(false); }} />
          {needSize && <p className="mt-2 text-sm text-burgundy">Please pick a size first.</p>}

          <div className="mt-6 flex gap-3">
            <div className="flex items-center border border-black/15 rounded-full bg-white">
              <button className="px-4 py-3" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <span className="w-6 text-center">{qty}</span>
              <button className="px-4 py-3" onClick={() => setQty((q) => Math.min(10, q + 1))}>+</button>
            </div>
            <button
              className="btn btn-dark flex-1"
              disabled={!!pre?.closed}
              onClick={() => {
                if (!size) return setNeedSize(true);
                add(product, size, qty);
                setAdded(true);
                setTimeout(() => setAdded(false), 1800);
              }}
            >
              {pre?.closed ? "Pre-order closed" : added ? <><Check size={16} /> Added to bag</> : `${pre ? "Pre-order" : "Add to bag"} · ${rm(product.price_sen * qty)}`}
            </button>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3 text-xs text-neutral-600">
            <div className="card p-4 flex flex-col gap-2"><Truck size={18} className="text-burgundy" />Free delivery over RM200</div>
            <div className="card p-4 flex flex-col gap-2"><ShieldCheck size={18} className="text-burgundy" />Secure FPX and card</div>
            <div className="card p-4 flex flex-col gap-2"><RotateCcw size={18} className="text-burgundy" />Size exchange help</div>
          </div>

          <div className="mt-8 border-t border-black/10">
            <Acc title="Description" open>
              <p>{product.description}</p>
            </Acc>
            <Acc title="Details" open>
              <dl className="grid grid-cols-[110px_1fr] gap-y-2">
                {product.details.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-neutral-500">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </Acc>
            <Acc title="Care">
              <p>Wash cold inside out. Do not bleach. Tumble dry low or hang dry. Do not iron on the artwork.</p>
            </Acc>
          </div>
        </div>
      </div>
    </div>
  );
}

function Acc({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  const [o, setO] = useState(!!open);
  return (
    <div className="border-b border-black/10">
      <button onClick={() => setO(!o)} className="w-full flex justify-between items-center py-4 font-semibold">
        {title}
        <ChevronDown size={18} className={`transition-transform ${o ? "rotate-180" : ""}`} />
      </button>
      <div className={`grid transition-all duration-300 ${o ? "grid-rows-[1fr] pb-5" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden text-sm text-neutral-700 leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

function ZoomImage({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [z, setZ] = useState<{ x: number; y: number } | null>(null);
  return (
    <div
      ref={ref}
      className="relative aspect-square rounded-[2rem] bg-[#ece4d6] overflow-hidden cursor-zoom-in"
      onMouseMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        setZ({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
      }}
      onMouseLeave={() => setZ(null)}
    >
      <img
        key={src}
        src={src}
        alt={alt}
        className="absolute inset-0 w-full h-full object-contain p-6 transition-transform duration-200 ease-out fade-up"
        style={z ? { transform: "scale(2.2)", transformOrigin: `${z.x}% ${z.y}%` } : undefined}
      />
      <span className="absolute bottom-4 right-4 text-[11px] uppercase tracking-widest text-black/40 hidden md:block">Hover to zoom</span>
    </div>
  );
}
