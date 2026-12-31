import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { ChevronDown, Truck, ShieldCheck, RotateCcw } from "lucide-react";
import { useProduct } from "../lib/useProducts";
import BundleBuilder from "../components/BundleBuilder";
import { rm } from "../lib/format";
import { useConfig } from "../lib/useConfig";
import PreorderBar from "../components/PreorderBar";
import { useTheme, themeFromColour } from "../lib/theme";

export default function ProductPage() {
  const { slug = "" } = useParams();
  const product = useProduct(slug);
  const pre = useConfig()?.preorder;
  const [img, setImg] = useState(0);

  const theme = useTheme();
  // Show the photo of the colour the site is set to.
  useEffect(() => {
    if (!product) return;
    const im = product.colours?.find((c) => themeFromColour(c.name) === theme)?.image;
    const k = im ? product.images.indexOf(im) : -1;
    setImg(k >= 0 ? k : 0);
  }, [slug, theme, !!product]);

  if (product === null) return <div className="pt-40 text-center">Product not found.</div>;
  if (!product) return <div className="pt-40 pb-40 text-center text-neutral-400">Loading…</div>;

  return (
    <div className="pt-24 pb-24 mx-auto max-w-7xl px-5 md:px-8">
      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-10 lg:gap-16">
        <div className="lg:sticky lg:top-24 self-start">
          <ZoomImage src={product.images[img]} alt={product.name} />
          <div className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-3">
            {product.images.map((s, i) => (
              <button
                key={s}
                onClick={() => setImg(i)}
                className={`aspect-square rounded-2xl bg-[#ece4d6] overflow-hidden border-2 transition ${i === img ? "border-burgundy" : "border-transparent hover:border-black/20"}`}
              >
                <img src={s} alt="" className={`w-full h-full ${s.endsWith(".jpg") ? "object-cover" : "object-contain p-2"}`} />
              </button>
            ))}
          </div>
        </div>

        <div className="fade-up">
          <p className="text-xs uppercase tracking-[0.3em] text-burgundy/70">{(product.colours?.length ? product.colours.map((c) => c.name) : [product.colour_name]).join(" · ")}</p>
          <h1 className="display text-5xl md:text-7xl text-burgundy-900 mt-3">{product.name}</h1>
          <p className="mt-3 text-neutral-600">{product.tagline}</p>
          <div className="mt-5 flex items-baseline gap-3">
            <p className="text-3xl font-semibold">{rm(product.price_sen)}</p>
            {product.compare_at_sen && <p className="text-lg text-neutral-400 line-through">{rm(product.compare_at_sen)}</p>}
            {product.compare_at_sen && pre && <span className="text-xs font-semibold rounded-full bg-burgundy/10 text-burgundy px-2.5 py-1">Launch price</span>}
          </div>

          {pre && <div className="mt-6"><PreorderBar p={pre} /></div>}

          <div className="mt-8"><BundleBuilder product={product} onColour={(name) => { const im = product.colours?.find((c) => c.name === name)?.image; const k = im ? product.images.indexOf(im) : -1; if (k >= 0) setImg(k); }} /></div>

          <div className="mt-8 grid grid-cols-3 gap-3 text-xs leading-snug text-neutral-600">
            <div className="card p-4 flex flex-col gap-2"><Truck size={18} className="text-burgundy" /><span><b className="block text-ink font-semibold">Free delivery</b>Collect from agent (student UNITEN)</span></div>
            <div className="card p-4 flex flex-col gap-2"><ShieldCheck size={18} className="text-burgundy" /><span><b className="block text-ink font-semibold">Secure payment</b>FPX online banking or card</span></div>
            <div className="card p-4 flex flex-col gap-2"><RotateCcw size={18} className="text-burgundy" /><span><b className="block text-ink font-semibold">Right size</b>We help you exchange sizes</span></div>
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
