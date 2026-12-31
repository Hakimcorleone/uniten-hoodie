import { Link } from "react-router";
import { useProducts } from "../lib/useProducts";
import { rm } from "../lib/format";
import { useTheme, themeFromColour } from "../lib/theme";

export default function Shop() {
  const products = useProducts();
  const theme = useTheme();
  return (
    <div className="pt-28 pb-24 mx-auto max-w-7xl px-5 md:px-8">
      <p className="text-xs uppercase tracking-[0.3em] text-burgundy/70 fade-up">The collection</p>
      <h1 className="display text-6xl md:text-8xl text-burgundy-900 mt-3 fade-up">Shop</h1>
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {!products && [0, 1, 2].map((i) => <div key={i} className="aspect-[4/5] rounded-3xl bg-black/5 animate-pulse" />)}
        {products?.map((p, i) => {
          const front = p.colours?.find((c) => themeFromColour(c.name) === theme)?.image || p.images[0];
          const k = p.images.indexOf(front);
          const back = (k >= 0 && p.images[k + 1]) || p.images[1] || front;
          return (
          <Link key={p.id} to={`/product/${p.slug}`} className="group fade-up" style={{ animationDelay: `${i * 80}ms` }}>
            <div className="relative aspect-[4/5] rounded-3xl bg-[#ece4d6] overflow-hidden">
              <img src={front} alt={p.name} className="absolute inset-0 w-full h-full object-contain p-8 transition-all duration-700 group-hover:scale-105 group-hover:opacity-0" />
              <img src={back} alt="" className="absolute inset-0 w-full h-full object-contain p-8 opacity-0 scale-95 transition-all duration-700 group-hover:opacity-100 group-hover:scale-100" />
              {p.compare_at_sen && (
                <span className="absolute top-4 left-4 rounded-full bg-burgundy text-ivory text-xs font-semibold px-3 py-1">Launch price</span>
              )}
            </div>
            <div className="mt-4 flex justify-between gap-4">
              <div>
                <p className="font-semibold">{p.name}</p>
                <p className="text-sm text-neutral-500">{p.colour_name}</p>
              </div>
              <p className="font-semibold">{rm(p.price_sen)}</p>
            </div>
          </Link>
          );
        })}
      </div>
    </div>
  );
}
