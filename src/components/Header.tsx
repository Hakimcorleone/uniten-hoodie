import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { ShoppingBag, User, Menu, X } from "lucide-react";
import { useStore } from "../lib/store";

export default function Header() {
  const { count, setBagOpen, me } = useStore();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const dark = pathname === "/" && !scrolled;

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  const link = "text-sm font-medium tracking-wide hover:opacity-70 transition-opacity";
  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-colors duration-300 ${
        dark ? "text-ivory" : "bg-paper/85 backdrop-blur-md text-ink border-b border-black/5"
      }`}
    >
      <div className="mx-auto max-w-7xl px-5 md:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="display text-2xl tracking-tight">
          UNITEN<span className={dark ? "text-ivory/60" : "text-burgundy"}>.</span>HOODIE
        </Link>
        <nav className="hidden md:flex items-center gap-8">
          <NavLink to="/shop" className={link}>Shop</NavLink>
          <NavLink to="/product/uniten-varsity-hoodie" className={link}>Varsity Hoodie</NavLink>
          <NavLink to="/affiliate" className={link}>Affiliate</NavLink>
          {me.user?.is_admin && <NavLink to="/admin" className={link}>Admin</NavLink>}
        </nav>
        <div className="flex items-center gap-1">
          <Link to={me.user ? "/account" : "/login"} className="p-2.5 rounded-full hover:bg-black/5" aria-label="Account">
            <User size={20} />
          </Link>
          <button onClick={() => setBagOpen(true)} className="relative p-2.5 rounded-full hover:bg-black/5" aria-label="Bag">
            <ShoppingBag size={20} />
            {count > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-burgundy text-ivory text-[11px] font-bold grid place-items-center ring-2 ring-paper">
                {count}
              </span>
            )}
          </button>
          <button className="md:hidden p-2.5" onClick={() => setOpen((v) => !v)} aria-label="Menu">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      {open && (
        <div className="md:hidden bg-paper text-ink border-t border-black/5 px-5 py-4 flex flex-col gap-4">
          <Link to="/shop">Shop</Link>
          <Link to="/product/uniten-varsity-hoodie">Varsity Hoodie</Link>
          <Link to="/affiliate">Affiliate</Link>
          {me.user?.is_admin && <Link to="/admin">Admin</Link>}
        </div>
      )}
    </header>
  );
}
