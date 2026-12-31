import { useEffect, useLayoutEffect, useRef } from "react";
import { Link } from "react-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, ArrowDown } from "lucide-react";
import { useProduct } from "../lib/useProducts";
import BundleBuilder from "../components/BundleBuilder";
import { rm } from "../lib/format";
import { useConfig, closeDate } from "../lib/useConfig";
import PreorderBar from "../components/PreorderBar";
import { useTheme, setTheme, THEME_IMG, THEME_COLOUR, type Theme } from "../lib/theme";


// Points on the front photo (fractions of width/height) that the detail section zooms into.
const DETAILS = [
  { x: 0.5, y: 0.5, s: 1, n: "00", t: "The Varsity Hoodie", d: "One hoodie. Done properly." },
  { x: 0.5, y: 0.45, s: 2.3, n: "01", t: "Ivory arch", d: "Solid ivory UNITEN wordmark, 30 cm wide, 9 cm tall. Embroidery or appliqué." },
  { x: 0.5, y: 0.17, s: 2.3, n: "02", t: "Lined hood", d: "Deep double-layer hood that keeps its shape." },
  { x: 0.5, y: 0.73, s: 2.3, n: "03", t: "Kangaroo pocket", d: "Roomy front pocket for your phone, keys and student card." },
  { x: 0.16, y: 0.83, s: 2.8, n: "04", t: "Ribbed cuffs", d: "Firm rib at the cuffs and hem. Holds its shape wash after wash." },
];

const CAMPUS = [
  { t: "8AM\nlecture.", d: "Cold hall. Warm fleece.", img: "front" as const, bg: "bg-burgundy", fg: "text-ivory", rot: -6 },
  { t: "Lab till\nlate.", d: "Relaxed fit for long nights.", img: "back" as const, bg: "bg-ivory", fg: "text-burgundy-900", rot: 5 },
  { t: "Convo\nseason.", d: "Photos you'll keep forever.", img: "front" as const, bg: "bg-burgundy-950", fg: "text-ivory", rot: -3 },
];

const reduce = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Home() {
  const root = useRef<HTMLDivElement>(null);
  const product = useProduct("uniten-varsity-hoodie");
  const cfg = useConfig();
  const pre = cfg?.preorder;
  const theme = useTheme();
  const IMG = THEME_IMG[theme];
  const colourWord = theme === "navy" ? "navy" : "burgundy";

  useLayoutEffect(() => {
    if (reduce()) return;
    const ctx = gsap.context(() => {
      // ---- Hero intro
      const intro = gsap.timeline({ defaults: { ease: "expo.out" } });
      intro
        .from(".hero-char", { yPercent: 115, duration: 1.4, stagger: 0.06 })
        .from(".hero-back", { opacity: 0, scale: 1.15, duration: 2 }, 0.1)
        .from(".hero-img", { y: 120, scale: 0.85, opacity: 0, duration: 1.6 }, 0.25)
        .from(".hero-meta > *", { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.7);

      // ---- Hero scroll
      gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.5 } })
        .to(".hero-back", { yPercent: -18, ease: "none" }, 0)
        .to(".hero-word", { yPercent: -60, scale: 1.06, ease: "none" }, 0)
        .to(".hero-img", { yPercent: 18, scale: 0.86, rotate: -4, ease: "none" }, 0)
        .to(".hero-meta", { opacity: 0, y: -40, ease: "none" }, 0);

      // ---- Marquee speeds with scroll
      gsap.to(".mq-track", {
        xPercent: -25,
        ease: "none",
        scrollTrigger: { trigger: ".mq", start: "top bottom", end: "bottom top", scrub: 0.5 },
      });

      // ---- 360 turn
      const turn = gsap.timeline({
        scrollTrigger: { trigger: ".turn", start: "top top", end: "+=220%", scrub: 0.8, pin: true, anticipatePin: 1 },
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
        scrollTrigger: { trigger: ".zoom", start: "top top", end: `+=${DETAILS.length * 90}%`, scrub: 0.8, pin: true, anticipatePin: 1 },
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
          scrollTrigger: { trigger: ".h-wrap", start: "top top", end: () => "+=" + dist(), scrub: 0.6, pin: true, anticipatePin: 1, invalidateOnRefresh: true },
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
      <section className="hero relative h-[100svh] min-h-[620px] text-ivory overflow-hidden grain">
        <div className="absolute inset-0" style={{ background: HERO_BG.burgundy }} />
        <div className={`hero-bg-navy absolute inset-0 will-change-[opacity] transition-opacity duration-700 ease-out ${theme === "navy" ? "opacity-100" : "opacity-0"}`} style={{ background: HERO_BG.navy }} />
        <HeroHoodie theme={theme} />
        <div className="hero-meta absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-5 md:px-8 pb-6 md:pb-10 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-ivory/60">
              {pre && !pre.closed ? `Pre-order · ${pre.sold}/${pre.target} · closes ${closeDate(pre.close_at)}` : "The Varsity Hoodie"}
            </p>
            <p className="mt-2 text-lg md:text-xl font-medium">{THEME_COLOUR[theme]}. Ivory arch. 300 GSM fleece.</p>
            <ColourSwitch theme={theme} />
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
              <p className="mt-4 max-w-sm text-neutral-600">No print on the back. Just smooth {colourWord} fleece and a relaxed drop shoulder.</p>
            </div>
          </div>
          <div className="order-1 md:order-2 relative h-[56vh] md:h-[78vh] [perspective:1800px] flex items-end justify-center pt-20">
            <div className="flipper will-change-transform relative w-[78vw] max-w-[560px] aspect-square [transform-style:preserve-3d]">
              <img src={IMG.front} alt="Front of hoodie" className="absolute inset-0 w-full h-full object-contain [backface-visibility:hidden]" />
              <img
                src={IMG.back}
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
            <img src={IMG.photo} alt="Hoodie details" className="zoom-img absolute inset-0 w-full h-full object-cover will-change-transform" />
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
                src={IMG[p.img]}
                alt=""
                data-rot={p.rot}
                className="h-img will-change-transform absolute right-[-12%] md:right-[4%] bottom-[8%] w-[85vw] md:w-[44vw] max-w-[640px] drop-shadow-[0_40px_60px_rgba(0,0,0,.35)]"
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
              { v: 300, u: "GSM", l: "Cotton/poly fleece, 300 GSM" },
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
  const theme = useTheme();
  return (
    <section className="buy bg-ivory py-24 md:py-32 overflow-hidden">
      <div className="mx-auto max-w-7xl px-5 md:px-8 grid md:grid-cols-2 gap-10 items-center">
        <div className="relative">
          <div className="absolute inset-8 rounded-full bg-burgundy/10 blur-3xl" />
          <img src={THEME_IMG[theme].front} alt={product.name} className="buy-img will-change-transform relative w-full max-w-[560px] mx-auto drop-shadow-[0_30px_40px_rgba(42,10,17,.35)]" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-burgundy/70">{(product.colours?.length ? product.colours.map((c) => c.name) : [product.colour_name]).join(" · ")}</p>
          <h2 className="display text-5xl md:text-7xl text-burgundy-900 mt-3">{product.name}</h2>
          <div className="mt-4 flex items-baseline gap-3">
            <p className="text-3xl font-semibold text-burgundy-900">{rm(product.price_sen)}</p>
            {product.compare_at_sen && <p className="text-lg text-neutral-500 line-through">{rm(product.compare_at_sen)}</p>}
          </div>
          <p className="mt-5 text-neutral-700 max-w-md">{product.description}</p>
          {pre && <div className="mt-6 max-w-md"><PreorderBar p={pre} /></div>}
          <div className="mt-8 max-w-xl"><BundleBuilder product={product} /></div>
          <p className="mt-5 text-xs text-neutral-500">Free delivery: collect from our agent (student UNITEN). Pay with FPX online banking or card.</p>
        </div>
      </div>
    </section>
  );
}

const THEMES: Theme[] = ["burgundy", "navy"];
const SWATCH: Record<Theme, string> = { burgundy: "#591522", navy: "#101e34" };

const HERO_BG: Record<Theme, string> = {
  burgundy: "radial-gradient(60% 50% at 50% 55%, #7a1f31 0%, transparent 70%), #2a0a11",
  navy: "radial-gradient(60% 50% at 50% 55%, #2c4775 0%, transparent 70%), #0d1a2e",
};

/** Set by HeroHoodie so the swatches can run the same slide animation. */
let heroGo: ((t: Theme) => void) | null = null;

/**
 * Hero hoodie. Both colour photos are stacked. Dragging (finger or mouse) moves the photo
 * live with the pointer and crossfades in the other colour and background. Release past a
 * third of the way, or flick, to switch. Only transform and opacity change, set straight on
 * the elements each frame, so it stays on the GPU and React does not re-render while dragging.
 */
function HeroHoodie({ theme }: { theme: Theme }) {
  const imgs = useRef<(HTMLImageElement | null)[]>([]);
  const zone = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLHeadingElement>(null);
  const back = useRef<HTMLParagraphElement>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const tween = useRef<gsap.core.Tween | null>(null);
  const drag = useRef<{ x: number; y: number; lx: number; lt: number; v: number; p: number; d: number; horiz: boolean | null; id: number } | null>(null);
  const moved = useRef(false);

  const els = () => {
    const cur = THEMES.indexOf(themeRef.current);
    return { cur: imgs.current[cur], nxt: imgs.current[1 - cur], bg: document.querySelector<HTMLElement>(".hero-bg-navy") };
  };
  const span = () => Math.min(window.innerWidth, 720);
  const hold = () => {
    const { cur, nxt, bg } = els();
    for (const el of [cur, nxt, bg]) if (el) el.style.transition = "none";
  };
  const apply = (p: number, d: number) => {
    const { cur, nxt, bg } = els();
    if (!cur || !nxt) return;
    const w = span() * 0.55;
    cur.style.transform = `translate3d(${d * p * w}px,0,0) rotate(${d * p * 9}deg) scale(${1 - 0.1 * p})`;
    cur.style.opacity = String(1 - p);
    nxt.style.transform = `translate3d(${-d * (1 - p) * w}px,0,0) rotate(${-d * (1 - p) * 9}deg) scale(${0.9 + 0.1 * p})`;
    nxt.style.opacity = String(p);
    if (bg) bg.style.opacity = String(themeRef.current === "navy" ? 1 - p : p);
    // Text layers slide a little the other way and settle back: depth while swiping.
    const bump = Math.sin(p * Math.PI) * d;
    if (word.current) word.current.style.transform = `translate3d(${-bump * 28}px,0,0)`;
    if (back.current) back.current.style.transform = `translate3d(${-bump * 12}px,0,0)`;
  };
  // Hand control back to the classes once React shows the new colour, with no flash.
  const release = () => {
    const all = [...imgs.current, document.querySelector<HTMLElement>(".hero-bg-navy"), word.current, back.current];
    for (const el of all) if (el) { el.style.transition = "none"; el.style.transform = ""; el.style.opacity = ""; }
    requestAnimationFrame(() => requestAnimationFrame(() => { for (const el of all) if (el) el.style.transition = ""; }));
  };
  const finish = (from: number, d: number, commit: boolean, v = 0) => {
    tween.current?.kill();
    hold();
    const o = { p: from };
    const left = commit ? 1 - from : from;
    tween.current = gsap.to(o, {
      p: commit ? 1 : 0,
      duration: Math.max(0.28, Math.min(0.7, left * 0.75 - Math.min(Math.abs(v), 2) * 0.08)),
      ease: commit ? "power3.out" : "back.out(1.4)",
      onUpdate: () => apply(o.p, d),
      onComplete: () => {
        tween.current = null;
        if (commit) {
          setTheme(themeRef.current === "navy" ? "burgundy" : "navy", false);
          requestAnimationFrame(release);
        } else release();
      },
    });
  };

  // Pointer and phone-tilt parallax. Each layer moves by a different amount, eased by GSAP.
  useEffect(() => {
    if (reduce()) return;
    const mk = (sel: string) => ({
      x: gsap.quickTo(sel, "x", { duration: 0.9, ease: "power3.out" }),
      y: gsap.quickTo(sel, "y", { duration: 0.9, ease: "power3.out" }),
    });
    const L = [
      { q: mk(".hb-tilt"), k: -10 },
      { q: mk(".hw-tilt"), k: -22 },
      { q: mk(".hh-tilt"), k: 26 },
    ];
    const rot = gsap.quickTo(".hh-tilt", "rotation", { duration: 0.9, ease: "power3.out" });
    const go = (nx: number, ny: number) => {
      for (const l of L) {
        l.q.x(nx * l.k);
        l.q.y(ny * l.k * 0.6);
      }
      rot(nx * 3);
    };
    const onMouse = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || window.scrollY > window.innerHeight) return;
      go((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    let base: number | null = null;
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null || window.scrollY > window.innerHeight) return;
      if (base === null) base = e.beta;
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      go(clamp(e.gamma / 25), clamp((e.beta - base) / 25));
    };
    window.addEventListener("pointermove", onMouse, { passive: true });
    // Phones that give tilt without asking (Android). iPhone needs a permission prompt, so it is skipped.
    const DOE = (window as any).DeviceOrientationEvent;
    const tilt = DOE && typeof DOE.requestPermission !== "function";
    if (tilt) window.addEventListener("deviceorientation", onTilt, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMouse);
      if (tilt) window.removeEventListener("deviceorientation", onTilt);
    };
  }, []);

  useEffect(() => {
    heroGo = (t) => {
      if (t === themeRef.current || tween.current) return;
      finish(0, -1, true);
    };
    return () => {
      heroGo = null;
      tween.current?.kill();
    };
  }, []);

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || tween.current) return;
    drag.current = { x: e.clientX, y: e.clientY, lx: e.clientX, lt: e.timeStamp, v: 0, p: 0, d: -1, horiz: null, id: e.pointerId };
  };
  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.horiz === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      g.horiz = Math.abs(dx) > Math.abs(dy);
      if (!g.horiz) return (drag.current = null);
      zone.current?.setPointerCapture(g.id);
      hold();
    }
    const dt = Math.max(1, e.timeStamp - g.lt);
    g.v = g.v * 0.6 + ((e.clientX - g.lx) / dt) * 0.4;
    g.lx = e.clientX;
    g.lt = e.timeStamp;
    g.d = dx < 0 ? -1 : 1;
    // Follows the finger 1:1 at first, then resists a little near the end.
    const raw = Math.abs(dx) / (span() * 0.6);
    g.p = raw < 0.8 ? raw : 0.8 + (1 - Math.exp(-(raw - 0.8) * 4)) * 0.2;
    apply(g.p, g.d);
  };
  const onUp = () => {
    const g = drag.current;
    drag.current = null;
    if (!g || !g.horiz) return;
    moved.current = true;
    const flick = Math.abs(g.v) > 0.45 && Math.sign(g.v) === g.d;
    finish(g.p, g.d, g.p > 0.33 || flick, g.v);
  };
  const onCancel = () => {
    const g = drag.current;
    drag.current = null;
    if (g?.horiz) finish(g.p, g.d, false);
  };

  return (
    <div
      ref={zone}
      className="absolute inset-0 flex items-end justify-center pb-[14vh] md:pb-[6vh] touch-pan-y select-none cursor-grab active:cursor-grabbing"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
      onClickCapture={(e) => {
        if (moved.current) {
          moved.current = false;
          e.stopPropagation();
        }
      }}
    >
      <div className="relative w-[82vw] max-w-[600px]">
        {/* Depth layers, back to front: outline word, solid word, hoodie. */}
        <div className="hero-back pointer-events-none absolute left-1/2 -ml-[50vw] w-[100vw] top-[-62%] md:top-[-58%] flex justify-center will-change-transform">
          <div className="hb-tilt will-change-transform">
            <p ref={back} aria-hidden className="display whitespace-nowrap text-[46vw] md:text-[34vw] select-none" style={{ color: "transparent", WebkitTextStroke: "2px rgba(241,228,200,.28)" }}>
              UNITEN
            </p>
          </div>
        </div>
        <div className="hero-word pointer-events-none absolute left-1/2 -ml-[50vw] w-[100vw] top-[-6%] md:top-[-16%] flex justify-center will-change-transform">
          <div className="hw-tilt will-change-transform">
            <h1 ref={word} className="display whitespace-nowrap text-[30vw] md:text-[23vw] text-ivory select-none [text-shadow:0_20px_60px_rgba(0,0,0,.25)]">
              {"UNITEN".split("").map((c, i) => (
                <span key={i} className="inline-block overflow-hidden align-top">
                  <span className="hero-char inline-block">{c}</span>
                </span>
              ))}
            </h1>
          </div>
        </div>
      <div className="float relative">
        <div className="hh-tilt will-change-transform">
        <div onClick={() => heroGo?.(theme === "navy" ? "burgundy" : "navy")} className="hero-img cursor-pointer relative w-full drop-shadow-[0_40px_60px_rgba(0,0,0,.55)] will-change-transform">
          {THEMES.map((t, i) => (
            <img
              key={t}
              ref={(el) => void (imgs.current[i] = el)}
              src={THEME_IMG[t].front}
              alt={i === 0 ? `UNITEN Varsity Hoodie in ${THEME_COLOUR[theme]}` : ""}
              aria-hidden={i !== 0}
              fetchPriority={t === theme ? "high" : "low"}
              draggable={false}
              className={`xfade w-full will-change-transform ${i ? "absolute inset-0" : "relative"} ${
                t === theme ? "opacity-100 scale-100 rotate-0" : `opacity-0 scale-90 ${t === "navy" ? "rotate-6" : "-rotate-6"}`
              }`}
            />
          ))}
        </div>
        </div>
      </div>
      </div>
    </div>
  );
}

/** Colour swatches in the hero. Picking one recolours the whole site. */
function ColourSwitch({ theme }: { theme: Theme }) {
  return (
    <div className="mt-4 flex items-center gap-3">
      <div className="flex items-center gap-1.5 rounded-full bg-black/25 backdrop-blur p-1.5 ring-1 ring-ivory/15">
        {THEMES.map((t) => (
          <button
            key={t}
            onClick={() => (heroGo ? heroGo(t) : setTheme(t))}
            aria-label={THEME_COLOUR[t]}
            aria-pressed={t === theme}
            className={`flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1.5 text-xs font-semibold transition-colors ${
              t === theme ? "bg-ivory text-ink" : "text-ivory/75 hover:text-ivory"
            }`}
          >
            <span className="w-5 h-5 rounded-full ring-2 ring-ivory/70" style={{ background: SWATCH[t] }} />
            {THEME_COLOUR[t]}
          </button>
        ))}
      </div>
      <span className="text-[11px] uppercase tracking-[0.2em] text-ivory/50 md:hidden">Swipe to switch</span>
    </div>
  );
}
