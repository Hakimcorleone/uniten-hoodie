import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, type Product } from "./api";

export type CartLine = { productId: string; slug: string; name: string; image: string; size: string; qty: number; price_sen: number };
type Me = { user: { id: string; email: string; name: string; phone: string | null; is_admin: boolean } | null; affiliate: { id: string; code: string; status: string } | null };

type Store = {
  cart: CartLine[];
  add: (p: Product, size: string, qty?: number) => void;
  setQty: (productId: string, size: string, qty: number) => void;
  remove: (productId: string, size: string) => void;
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
const KEY = "uh_cart_v1";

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

  const add = useCallback((p: Product, size: string, qty = 1) => {
    setCart((c) => {
      const i = c.findIndex((l) => l.productId === p.id && l.size === size);
      if (i >= 0) {
        const n = [...c];
        n[i] = { ...n[i], qty: Math.min(10, n[i].qty + qty) };
        return n;
      }
      return [...c, { productId: p.id, slug: p.slug, name: p.name, image: p.images[0], size, qty, price_sen: p.price_sen }];
    });
    setBagOpen(true);
  }, []);
  const setQty = useCallback(
    (productId: string, size: string, qty: number) =>
      setCart((c) => c.map((l) => (l.productId === productId && l.size === size ? { ...l, qty: Math.max(1, Math.min(10, qty)) } : l))),
    [],
  );
  const remove = useCallback(
    (productId: string, size: string) => setCart((c) => c.filter((l) => !(l.productId === productId && l.size === size))),
    [],
  );
  const clear = useCallback(() => setCart([]), []);

  const value = useMemo(
    () => ({
      cart,
      add,
      setQty,
      remove,
      clear,
      count: cart.reduce((a, l) => a + l.qty, 0),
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
