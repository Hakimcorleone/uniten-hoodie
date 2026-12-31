import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, type Product } from "./api";

export type Pack = { id: string; name: string; pieces: number; price_sen: number; flexible?: boolean };
export const packPrice = (p: Pack, n: number) => (p.flexible ? Math.round((p.price_sen * n) / p.pieces) : p.price_sen);
export type CartLine = {
  key: string;
  productId: string;
  slug: string;
  name: string;
  image: string;
  packageId?: string;
  packageName?: string;
  pieces: number;
  sizes: string[];
  colours: string[];
  qty: number;
  price_sen: number;
};
type Me = { user: { id: string; email: string; name: string; phone: string | null; is_admin: boolean } | null; affiliate: { id: string; code: string; status: string } | null };

type Store = {
  cart: CartLine[];
  add: (p: Product, pack: Pack | null, sizes: string[], colours: string[], qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  count: number;
  subtotal: number;
  bagOpen: boolean;
  setBagOpen: (v: boolean) => void;
  me: Me;
  refreshMe: () => Promise<void>;
  meLoaded: boolean;
};

const Ctx = createContext<Store | null>(null);
const KEY = "uh_cart_v3";

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch {
      return [];
    }
  });
  const [bagOpen, setBagOpen] = useState(false);
  const [me, setMe] = useState<Me>({ user: null, affiliate: null });
  const [meLoaded, setMeLoaded] = useState(false);

  useEffect(() => localStorage.setItem(KEY, JSON.stringify(cart)), [cart]);

  const refreshMe = useCallback(async () => {
    try {
      setMe(await api<Me>("/me"));
    } finally {
      setMeLoaded(true);
    }
  }, []);
  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const add = useCallback((p: Product, pack: Pack | null, sizes: string[], colours: string[], qty = 1) => {
    const key = [p.id, pack?.id || "single", ...sizes.map((s, i) => `${colours[i] || ""}:${s}`)].join("|");
    const img = p.colours?.find((c) => c.name === colours[0])?.image || p.images[0];
    setCart((c) => {
      const i = c.findIndex((l) => l.key === key);
      if (i >= 0) {
        const n = [...c];
        n[i] = { ...n[i], qty: Math.min(10, n[i].qty + qty) };
        return n;
      }
      return [
        ...c,
        {
          key,
          productId: p.id,
          slug: p.slug,
          name: p.name,
          image: img,
          packageId: pack?.id,
          packageName: pack?.name,
          pieces: sizes.length,
          sizes,
          colours,
          qty,
          price_sen: pack ? packPrice(pack, sizes.length) : p.price_sen,
        },
      ];
    });
    setBagOpen(true);
  }, []);
  const setQty = useCallback(
    (key: string, qty: number) => setCart((c) => c.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(10, qty)) } : l))),
    [],
  );
  const remove = useCallback((key: string) => setCart((c) => c.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setCart([]), []);

  const value = useMemo(
    () => ({
      cart,
      add,
      setQty,
      remove,
      clear,
      count: cart.reduce((a, l) => a + l.qty * l.pieces, 0),
      subtotal: cart.reduce((a, l) => a + l.qty * l.price_sen, 0),
      bagOpen,
      setBagOpen,
      me,
      refreshMe,
      meLoaded,
    }),
    [cart, add, setQty, remove, clear, bagOpen, me, refreshMe, meLoaded],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
}
