import { useSyncExternalStore } from "react";

/** Site colour theme. It follows the hoodie colour the shopper picks. */
export type Theme = "burgundy" | "navy";
export const THEME_COLOUR: Record<Theme, string> = { burgundy: "Burgundy", navy: "French Navy" };
export const THEME_IMG: Record<Theme, { front: string; back: string; photo: string }> = {
  burgundy: { front: "/products/hoodie-front.webp", back: "/products/hoodie-back.webp", photo: "/products/hoodie-front.jpg" },
  navy: { front: "/products/hoodie-navy-front.webp", back: "/products/hoodie-navy-back.webp", photo: "/products/hoodie-navy-front.jpg" },
};

const KEY = "uh_theme";
const subs = new Set<() => void>();
let current: Theme = read();

function read(): Theme {
  try {
    return localStorage.getItem(KEY) === "navy" ? "navy" : "burgundy";
  } catch {
    return "burgundy";
  }
}

export function themeFromColour(name?: string | null): Theme | null {
  if (!name) return null;
  const n = name.toLowerCase();
  if (n.includes("navy") || n.includes("blue")) return "navy";
  if (n.includes("burgundy") || n.includes("maroon") || n.includes("red")) return "burgundy";
  return null;
}

let animTimer: number | undefined;
export function applyTheme(t: Theme, animate: boolean) {
  const el = document.documentElement;
  if (animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.classList.add("theme-anim");
    window.clearTimeout(animTimer);
    animTimer = window.setTimeout(() => el.classList.remove("theme-anim"), 900);
  }
  el.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "navy" ? "#0b1628" : "#2a0a11");
}

/** animate=false skips the page-wide colour fade (the hero runs its own). */
export function setTheme(t: Theme, animate = true) {
  if (t === current) return;
  current = t;
  try {
    localStorage.setItem(KEY, t);
  } catch {}
  applyTheme(t, animate);
  subs.forEach((f) => f());
}

export function setThemeFromColour(name?: string | null) {
  const t = themeFromColour(name);
  if (t) setTheme(t);
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => current,
    () => "burgundy",
  );
}

// Set the theme before the first paint, and warm the other colour's images.
if (typeof document !== "undefined") {
  applyTheme(current, false);
  for (const t of Object.values(THEME_IMG)) for (const src of Object.values(t)) new Image().src = src;
}
