import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, ArrowDown, Check } from "lucide-react";
import { useProduct } from "../lib/useProducts";
import { useStore } from "../lib/store";
import SizePicker from "../components/SizePicker";
import { rm } from "../lib/format";
import { useConfig, closeDate } from "../lib/useConfig";
import PreorderBar from "../components/PreorderBar";

const FRONT = "/products/hoodie-front.webp";
const BACK = "/products/hoodie-back.webp";
const PHOTO = "/products/hoodie-front.jpg";

// Points on the front photo (fractions of width/height) that the detail section zooms into.
const DETAILS = [
  { x: 0.5, y: 0.5, s: 1, n: "00", t: "The Varsity Hoodie", d: "One hoodie. Done properly." },
  { x: 0.5, y: 0.45, s: 2.3, n: "01", t: "Ivory arch", d: "Solid ivory UNITEN wordmark, 30 cm wide, 9 cm tall. Embroidery or appliqué." },
  { x: 0.5, y: 0.17, s: 2.3, n: "02", t: "Lined hood", d: "Deep double-layer hood that keeps its shape." },
  { x: 0.5, y: 0.73, s: 2.3, n: "03", t: "Kangaroo pocket", d: "Roomy front pocket for your phone, keys and student card." },
  { x: 0.16, y: 0.83, s: 2.8, n: "04", t: "Ribbed cuffs", d: "Firm rib at the cuffs and hem. Holds its shape wash after wash." },
];

const CAMPUS = [
  { t: "8AM\nlecture.", d: "Cold hall. Warm fleece.", img: FRONT, bg: "bg-burgundy", fg: "text-ivory", rot: -6 },
  { t: "Lab till\nlate.", d: "Relaxed fit for long nights.", img: BACK, bg: "bg-ivory", fg: "text-burgundy-900", rot: 5 },
  { t: "Convo\nseason.", d: "Photos you'll keep forever.", img: FRONT, bg: "bg-burgundy-950", fg: "text-ivory", rot: -3 },
];

const reduce = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Home() {
  const root = useRef<HTMLDivElement>(null);
  const product = useProduct("uniten-varsity-hoodie");
  const cfg = useConfig();
  const pre = cfg?.preorder;

  useLayoutEffect(() => {
    if (reduce()) return;
    const ctx = gsap.context(() => {
      // ---- Hero intro
      const intro = gsap.timeline({ defaults: { ease: "expo.out" } });
      intro
        .from(".hero-char", { yPercent: 115, duration: 1.4, stagger: 0.06 })
        .from(".hero-img", { y: 120, scale: 0.85, opacity: 0, duration: 1.6 }, 0.25)
        .from(".hero-meta > *", { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.7);

      // ---- Hero scroll
      gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } })
        .to(".hero-word", { yPercent: -35, scale: 1.08, ease: "none" }, 0)
        .to(".hero-img", { yPercent: 18, scale: 0.86, rotate: -4, ease: "none" }, 0)
        .to(".hero-meta", { opacity: 0, y: -40, ease: "none" }, 0);

      // ---- Marquee speeds with scroll
      gsap.to(".mq-track", {
        xPercent: -25,
        ease: "none",
        scrollTrigger: { trigger: ".mq", start: "top bottom", end: "bottom top", scrub: true },
      });

      // ---- 360 turn
      const turn = gsap.timeline({
        scrollTrigger: { trigger: ".turn", start: "top top", end: "+=220%", scrub: 0.8, pin: true },
      });
      turn
        .fromTo(".flipper", { rotateY: -18 }, { rotateY: 198, ease: "power1.inOut", duration: 1 }, 0)
        .fromTo(".flip-shadow", { scaleX: 1 }, { scaleX: 0.35, duration: 0.5, ease: "sine.in" }, 0)
        .to(".flip-shadow", { scaleX: 1, duration: 0.5, ease: "sine.out" }, 0.5)
        .fromTo(".turn-bg", { xPercent: 10 }, { xPercent: -40, ease: "none", duration: 1 }, 0)
        .to(".turn-step-1", { opacity: 0, y: -30, duration: 0.15 }, 0.38)
        .fromTo(".turn-step-2", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.15 }, 0.5)
        .fromTo(".turn-bar", { scaleX: 0 }, { scaleX: 1, ease: "none", duration: 1 }, 0);

      // ---- Detail zoom
      const z = gsap.timeline({
        scrollTrigger: { trigger: ".zoom", start: "top top", end: `+=${DETAILS.length * 90}%`, scrub: 0.8, pin: true },
      });
      DETAILS.forEach((p, i) => {
        if (i === 0) return;
        const at = i - 1;
        z.to(
          ".zoom-img",
          { scale: p.s, xPercent: (0.5 - p.x) * 100 * p.s, yPercent: (0.5 - p.y) * 100 * p.s, duration: 1, ease: "power2.inOut" },
          at,
        )
          .to(`.zoom-cap-${i - 1}`, { opacity: 0, y: -20, duration: 0.3 }, at + 0.1)
          .fromTo(`.zoom-cap-${i}`, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.3 }, at + 0.55)
          .to(".zoom-count", { innerText: i, snap: { innerText: 1 }, duration: 0.01 }, at + 0.55);
      });
      z.to(".zoom-img", { scale: 1, xPercent: 0, yPercent: 0, duration: 1, ease: "power2.inOut" }, DETAILS.length - 1);

      // ---- Horizontal campus scroll
      const track = document.querySelector<HTMLElement>(".h-track");
      if (track) {
        const dist = () => track.scrollWidth - window.innerWidth;
        const h = gsap.to(track, {
          x: () => -dist(),
          ease: "none",
          scrollTrigger: { trigger: ".h-wrap", start: "top top", end: () => "+=" + dist(), scrub: 0.6, pin: true, invalidateOnRefresh: true },
        });
        gsap.utils.toArray<HTMLElement>(".h-img").forEach((el) => {
          gsap.fromTo(
            el,
            { rotate: Number(el.dataset.rot) * 2, y: 60 },
            {
              rotate: Number(el.dataset.rot) * -1,
              y: -40,
              ease: "none",
              scrollTrigger: { trigger: el.closest(".h-panel"), containerAnimation: h, start: "left right", end: "right left", scrub: true },
            },
          );
        });
      }

      // ---- Reveals and counters
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) =>
        gsap.from(el, { y: 50, opacity: 0, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 88%" } }),
      );
      gsap.utils.toArray<HTMLElement>(".count").forEach((el) => {
        const end = Number(el.dataset.to);
        gsap.fromTo(
          el,
          { innerText: 0 },
          { innerText: end, duration: 1.6, ease: "power2.out", snap: { innerText: 1 }, scrollTrigger: { trigger: el, start: "top 90%" } },
        );
      });
    }, root);
    return () => ctx.revert();
  }, []);

  // The buy block appears once the product loads, so re-measure the page and animate it then.
  const hasProduct = !!product;
  useLayoutEffect(() => {
    if (!hasProduct) return;
    const ctx = gsap.context(() => {
      if (!reduce())
        gsap.from(".buy-img", { scale: 0.8, rotate: -8, opacity: 0, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: ".buy", start: "top 70%" } });
    }, root);
    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [hasProduct]);

  return (
    <div ref={root} className="overflow-x-clip">
      {/* HERO */}
      <section className="hero relative h-[100svh] min-h-[620px] bg-burgundy-900 text-ivory overflow-hidden grain">
        <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_55%,#7a1f31_0%,transparent_70%)]" />
        <h1 className="hero-word display absolute inset-x-0 top-[13vh] md:top-[9vh] text-center text-[27vw] md:text-[23vw] text-ivory/95 select-none">
          {"UNITEN".split("").map((c, i) => (
            <span key={i} className="inline-block overflow-hidden align-top">
              <span className="hero-char inline-block">{c}</span>
            </span>
          ))}
        </h1>
        <div className="absolute inset-x-0 bottom-[14vh] md:bottom-[6vh] flex justify-center pointer-events-none">
          <div className="float">
            <img
              src={FRONT}
              alt="UNITEN Varsity Hoodie in burgundy"
              className="hero-img w-[82vw] max-w-[600px] drop-shadow-[0_40px_60px_rgba(0,0,0,.55)]"
              fetchPriority="high"
            />
          </div>
        </div>
        <div className="hero-meta absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-5 md:px-8 pb-6 md:pb-10 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-ivory/60">
              {pre && !pre.closed ? `Pre-order · ${pre.sold}/${pre.target} · closes ${closeDate(pre.close_at)}` : "The Varsity Hoodie"}
            </p>
            <p className="mt-2 text-lg md:text-xl font-medium">Burgundy. Ivory arch. 300 GSM fleece.</p>
          </div>
          <div className="flex gap-3">
            <Link to="/product/uniten-varsity-hoodie" className="btn btn-ivory">
              Shop now {product && <span className="opacity-60">· {rm(product.price_sen)}</span>}
            </Link>
            <a href="#turn" className="btn btn-ghost hidden sm:inline-flex">
              Explore <ArrowDown size={16} />
            </a>
          </div>
        </div>
      </section>

      {/* MARQUEE */}
      <section className="mq bg-ivory text-burgundy-900 py-5 overflow-hidden border-y border-burgundy/10">
        <div className="mq-track whitespace-nowrap">
          <div className="marquee inline-flex">
            {[0, 1].map((k) => (
              <span key={k} className="display text-4xl md:text-6xl pr-8">
                Wear the campus <span className="text-burgundy/40">✦</span> Heavyweight fleece <span className="text-burgundy/40">✦</span> Ivory arch{" "}
                <span className="text-burgundy/40">✦</span> Relaxed unisex fit <span className="text-burgundy/40">✦</span> Made for UNITEN{" "}
                <span className="text-burgundy/40">✦</span>{" "}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 360 TURN */}
      <section id="turn" className="turn relative h-[100svh] bg-paper overflow-hidden">
        <p className="turn-bg display absolute top-1/2 -translate-y-1/2 left-0 whitespace-nowrap text-[38vw] text-burgundy/[0.06] select-none">
          Front · Back · Front
        </p>
        <div className="relative h-full mx-auto max-w-7xl px-5 md:px-8 grid md:grid-cols-2 items-center">
          <div className="relative z-10 order-2 md:order-1 h-56 md:h-80">
            <div className="turn-step-1 absolute inset-x-0 top-0">
              <p className="text-xs uppercase tracking-[0.3em] text-burgundy/70">Turn it around · 01</p>
              <h2 className="display text-6xl md:text-8xl text-burgundy-900 mt-3">Bold<br />front.</h2>
              <p className="mt-4 max-w-sm text-neutral-600">A solid ivory arch across the chest, with UNIVERSITI TENAGA NASIONAL set right under it.</p>
            </div>
            <div className="turn-step-2 absolute inset-x-0 top-0 opacity-0">
              <p className="text-xs uppercase tracking-[0.3em] text-burgundy/70">Turn it around · 02</p>
              <h2 className="display text-6xl md:text-8xl text-burgundy-900 mt-3">Clean<br />back.</h2>
              <p className="mt-4 max-w-sm text-neutral-600">No print on the back. Just smooth burgundy fleece and a relaxed drop shoulder.</p>
            </div>
          </div>
          <div className="order-1 md:order-2 relative h-[56vh] md:h-[78vh] [perspective:1800px] flex items-end justify-center pt-20">
            <div className="flipper relative w-[78vw] max-w-[560px] aspect-square [transform-style:preserve-3d]">
              <img src={FRONT} alt="Front of hoodie" className="absolute inset-0 w-full h-full object-contain [backface-visibility:hidden]" />
              <img
                src={BACK}
                alt="Back of hoodie"
                className="absolute inset-0 w-full h-full object-contain [backface-visibility:hidden] [transform:rotateY(180deg)]"
              />
            </div>
            <div className="flip-shadow absolute bottom-[2%] w-[55%] max-w-[380px] h-6 rounded-[50%] bg-black/25 blur-xl" />
          </div>
        </div>
        <div className="absolute bottom-8 inset-x-0 mx-auto max-w-7xl px-5 md:px-8">
          <div className="h-[2px] bg-burgundy/10 overflow-hidden rounded">
            <div className="turn-bar h-full bg-burgundy origin-left" />
          </div>
        </div>
      </section>

      {/* DETAIL ZOOM */}
      <section className="zoom relative h-[100svh] bg-burgundy-950 text-ivory overflow-hidden">
        <div className="h-full mx-auto max-w-7xl px-5 md:px-8 grid md:grid-cols-[1.2fr_1fr] gap-8 items-center pt-20 pb-8">
          <div className="relative aspect-square w-[min(100%,50svh)] md:w-[min(100%,72svh)] mx-auto rounded-[2rem] overflow-hidden bg-white shadow-2xl">
            <img src={PHOTO} alt="Hoodie details" className="zoom-img absolute inset-0 w-full h-full object-cover will-change-transform" />
            <div className="absolute top-4 left-4 rounded-full bg-burgundy-950/80 backdrop-blur px-3 py-1.5 text-xs font-semibold tracking-widest">
              DETAIL <span className="zoom-count">0</span>/{DETAILS.length - 1}
            </div>
          </div>
          <div className="relative h-48 md:h-72">
            {DETAILS.map((p, i) => (
              <div key={p.n} className={`zoom-cap-${i} absolute inset-0 ${i ? "opacity-0" : ""}`}>
                <p className="display text-7xl md:text-9xl text-ivory/15">{p.n}</p>
                <h3 className="display text-4xl md:text-6xl -mt-6 md:-mt-10">{p.t}</h3>
                <p className="mt-4 max-w-md text-ivory/70">{p.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HORIZONTAL CAMPUS */}
      <section className="h-wrap relative h-[100svh] overflow-hidden bg-burgundy-950">
        <div className="h-track flex h-full w-max">
          {CAMPUS.map((p) => (
            <div key={p.t} className={`h-panel relative h-full w-[100vw] md:w-[80vw] shrink-0 ${p.bg} ${p.fg} overflow-hidden`}>
              <div className="absolute inset-0 p-8 md:p-16 flex flex-col justify-between z-10 pointer-events-none">
                <h3 className="display text-[19vw] md:text-[10vw] whitespace-pre-line">{p.t}</h3>
                <p className="text-lg md:text-2xl font-medium opacity-80">{p.d}</p>
              </div>
              <img
                src={p.img}
                alt=""
                data-rot={p.rot}
                className="h-img absolute right-[-12%] md:right-[4%] bottom-[8%] w-[85vw] md:w-[44vw] max-w-[640px] drop-shadow-[0_40px_60px_rgba(0,0,0,.35)]"
              />
            </div>
          ))}
          <div className="h-panel relative h-full w-[100vw] md:w-[60vw] shrink-0 bg-paper text-burgundy-900 flex flex-col justify-center p-8 md:p-16">
            <p className="text-xs uppercase tracking-[0.3em] text-burgundy/70">Ready when you are</p>
            <h3 className="display text-[18vw] md:text-[8vw] mt-4">Yours from<br />{product ? rm(product.price_sen) : "RM89"}.</h3>
            <Link to="/product/uniten-varsity-hoodie" className="btn btn-dark mt-8 self-start">
              Get yours <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* SPECS */}
      <section className="bg-paper py-24 md:py-36">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <p className="reveal text-xs uppercase tracking-[0.3em] text-burgundy/70">By the numbers</p>
          <h2 className="reveal display text-5xl md:text-8xl text-burgundy-900 mt-3 max-w-4xl">Made heavy. Made to last.</h2>
          <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { v: 300, u: "GSM", l: "Cotton/poly fleece, 280–320 GSM" },
              { v: 30, u: "cm", l: "Ivory arch across the chest" },
              { v: 5, u: "sizes", l: "S to XXL, relaxed unisex fit" },
              { v: 0, u: "print", l: "On the back. Clean and plain." },
            ].map((s) => (
              <div key={s.l} className="reveal card p-6 md:p-8">
                <p className="display text-6xl md:text-8xl text-burgundy">
                  <span className="count" data-to={s.v}>{s.v}</span>
                  <span className="text-2xl md:text-3xl ml-1 text-burgundy/60">{s.u}</span>
                </p>
                <p className="mt-4 text-sm text-neutral-600">{s.l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BUY */}
      {product && <BuyBlock product={product} pre={pre} />}

      {/* AFFILIATE */}
      <section className="relative bg-burgundy text-ivory py-24 md:py-36 overflow-hidden grain">
        <div className="mx-auto max-w-7xl px-5 md:px-8 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <p className="reveal text-xs uppercase tracking-[0.3em] text-ivory/60">Affiliate program</p>
            <h2 className="reveal display text-6xl md:text-8xl mt-3">Share it.<br />Earn {rm(cfg?.commission_per_unit_sen ?? 1000)}<span className="text-ivory/50 text-4xl md:text-6xl">/pc</span>.</h2>
            <p className="reveal mt-6 max-w-md text-ivory/75">
              Sign up free, get your own link, and earn a flat commission on every hoodie your friends buy. Track every click and sale live.
            </p>
            <div className="reveal mt-8 flex gap-3">
              <Link to="/affiliate" className="btn btn-ivory">Become an affiliate</Link>
            </div>
          </div>
          <ol className="grid gap-4">
            {[
              ["01", "Register", "Make a free account in under a minute."],
              ["02", "Share your link", "Post it on IG, TikTok, WhatsApp or your club group."],
              ["03", "Get paid", "Earn on every paid order made through your link."],
            ].map(([n, t, d]) => (
              <li key={n} className="reveal flex gap-5 items-start rounded-2xl bg-burgundy-900/50 border border-ivory/10 p-6">
                <span className="display text-4xl text-ivory/30">{n}</span>
                <div>
                  <p className="font-semibold text-lg">{t}</p>
                  <p className="text-ivory/70 text-sm mt-1">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}

function BuyBlock({ product, pre }: { product: NonNullable<ReturnType<typeof useProduct>>; pre?: import("../lib/useConfig").Preorder | null }) {
  const { add } = useStore();
  const [size, setSize] = useState("M");
  const [added, setAdded] = useState(false);
  return (
    <section className="buy bg-ivory py-24 md:py-32 overflow-hidden">
      <div className="mx-auto max-w-7xl px-5 md:px-8 grid md:grid-cols-2 gap-10 items-center">
        <div className="relative">
          <div className="absolute inset-8 rounded-full bg-burgundy/10 blur-3xl" />
          <img src={product.images[0]} alt={product.name} className="buy-img relative w-full max-w-[560px] mx-auto drop-shadow-[0_30px_40px_rgba(42,10,17,.35)]" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-burgundy/70">{product.colour_name} / Ivory</p>
          <h2 className="display text-5xl md:text-7xl text-burgundy-900 mt-3">{product.name}</h2>
          <div className="mt-4 flex items-baseline gap-3">
            <p className="text-3xl font-semibold text-burgundy-900">{rm(product.price_sen)}</p>
            {product.compare_at_sen && <p className="text-lg text-neutral-500 line-through">{rm(product.compare_at_sen)}</p>}
          </div>
          <p className="mt-5 text-neutral-700 max-w-md">{product.description}</p>
          {pre && <div className="mt-6 max-w-md"><PreorderBar p={pre} /></div>}
          <p className="mt-8 mb-3 text-sm font-semibold">Pick your size</p>
          <SizePicker sizes={product.sizes} value={size} onChange={setSize} />
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              className="btn btn-dark min-w-48"
              disabled={!!pre?.closed}
              onClick={() => {
                add(product, size);
                setAdded(true);
                setTimeout(() => setAdded(false), 1800);
              }}
            >
              {pre?.closed ? "Pre-order closed" : added ? <><Check size={16} /> Added</> : pre ? "Pre-order now" : "Add to bag"}
            </button>
            <Link to={`/product/${product.slug}`} className="btn btn-ghost text-burgundy-900">Full details</Link>
          </div>
          <p className="mt-5 text-xs text-neutral-500">Free delivery over RM200. Pay with FPX online banking or card.</p>
        </div>
      </div>
    </section>
  );
}
