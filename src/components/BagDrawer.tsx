import { useEffect } from "react";
import { Link } from "react-router";
import { Minus, Plus, X } from "lucide-react";
import { useStore } from "../lib/store";
import { rm } from "../lib/format";

export default function BagDrawer() {
  const { cart, bagOpen, setBagOpen, setQty, remove, subtotal } = useStore();
  useEffect(() => {
    const l = (window as any).__lenis;
    if (bagOpen) l?.stop();
    else l?.start();
    const k = (e: KeyboardEvent) => e.key === "Escape" && setBagOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [bagOpen, setBagOpen]);

  return (
    <div className={`fixed inset-0 z-50 ${bagOpen ? "" : "pointer-events-none"}`} aria-hidden={!bagOpen}>
      <div
        onClick={() => setBagOpen(false)}
        className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${bagOpen ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        className={`absolute right-0 top-0 h-full w-full max-w-md bg-paper shadow-2xl flex flex-col transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${
          bagOpen ? "translate-x-0" : "translate-x-full"
        }`}
        data-lenis-prevent
      >
        <div className="flex items-center justify-between px-6 h-16 border-b border-black/5">
          <p className="font-semibold">Your bag</p>
          <button onClick={() => setBagOpen(false)} className="p-2 -mr-2" aria-label="Close bag">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {cart.length === 0 && <p className="text-neutral-500 py-16 text-center">Your bag is empty.</p>}
          {cart.map((l) => (
            <div key={l.key} className="flex gap-4 py-4 border-b border-black/5">
              <div className="w-24 h-24 rounded-xl bg-[#ece4d6] grid place-items-center overflow-hidden shrink-0">
                <img src={l.image} alt="" className="w-full h-full object-contain p-1" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-2">
                  <p className="font-medium leading-tight">{l.name}{l.pieces > 1 && <span className="block text-sm text-burgundy">{l.packageName} · {l.pieces} pcs</span>}</p>
                  <p className="font-medium">{rm(l.price_sen * l.qty)}</p>
                </div>
                <p className="text-sm text-neutral-500 mt-0.5">{l.sizes.map((s, i) => `${l.colours?.[i] ? l.colours[i] + " " : ""}${s}`).join(", ")}</p>
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center border border-black/10 rounded-full">
                    <button className="p-2" onClick={() => setQty(l.key, l.qty - 1)} aria-label="Less"><Minus size={14} /></button>
                    <span className="w-6 text-center text-sm">{l.qty}</span>
                    <button className="p-2" onClick={() => setQty(l.key, l.qty + 1)} aria-label="More"><Plus size={14} /></button>
                  </div>
                  <button className="text-sm text-neutral-500 underline" onClick={() => remove(l.key)}>Remove</button>
                </div>
              </div>
            </div>
          ))}
        </div>
        {cart.length > 0 && (
          <div className="p-6 border-t border-black/5 space-y-4">
            <div className="flex justify-between font-semibold"><span>Subtotal</span><span>{rm(subtotal)}</span></div>
            <p className="text-xs text-neutral-500">Delivery is worked out at checkout. Free over RM200.</p>
            <Link to="/checkout" onClick={() => setBagOpen(false)} className="btn btn-dark w-full">Checkout</Link>
          </div>
        )}
      </aside>
    </div>
  );
}
