import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Header from "./components/Header";
import Footer from "./components/Footer";
import BagDrawer from "./components/BagDrawer";
import SocialProof from "./components/SocialProof";
import Home from "./pages/Home";
import Shop from "./pages/Shop";
import ProductPage from "./pages/Product";
import Checkout from "./pages/Checkout";
import OrderStatus from "./pages/OrderStatus";
import DemoPay from "./pages/DemoPay";
import { Login, Register } from "./pages/Auth";
import Account from "./pages/Account";
import AffiliateLanding from "./pages/AffiliateLanding";
import Admin from "./pages/Admin";
import { api } from "./lib/api";

gsap.registerPlugin(ScrollTrigger);
// Phones resize the window when the address bar hides. Don't re-measure for that, it makes pinned sections jump.
ScrollTrigger.config({ ignoreMobileResize: true });

function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    (window as any).__lenis = lenis;
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
}

function useReferral() {
  const { search, pathname } = useLocation();
  useEffect(() => {
    const ref = new URLSearchParams(search).get("ref");
    if (ref) api("/track", { method: "POST", json: { code: ref, path: pathname } }).catch(() => {});
  }, [search, pathname]);
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    const l = (window as any).__lenis;
    if (l) l.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }, [pathname]);
  return null;
}

export default function App() {
  useSmoothScroll();
  useReferral();
  const { pathname } = useLocation();
  const bare = pathname.startsWith("/pay/");
  return (
    <div className="min-h-screen flex flex-col">
      <ScrollTop />
      {!bare && <Header />}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/product/:slug" element={<ProductPage />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order/:id" element={<OrderStatus />} />
          <Route path="/pay/demo/:id" element={<DemoPay />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/account" element={<Account />} />
          <Route path="/affiliate" element={<AffiliateLanding />} />
          <Route path="/admin/*" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!bare && <Footer />}
      <BagDrawer />
      <SocialProof />
    </div>
  );
}

function NotFound() {
  return (
    <div className="pt-40 pb-32 text-center px-6">
      <p className="display text-7xl text-burgundy">404</p>
      <p className="mt-4 text-neutral-600">This page took a gap semester.</p>
    </div>
  );
}
