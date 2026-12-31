export type Product = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  price_sen: number;
  compare_at_sen: number | null;
  images: string[];
  sizes: string[];
  details: [string, string][];
  colour_name: string | null;
  colour_hex: string | null;
  colours: { name: string; hex: string; image?: string }[];
  active: boolean;
  sort: number;
};

export async function api<T = any>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init || {};
  const r = await fetch("/api" + path, {
    credentials: "same-origin",
    ...rest,
    headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...(rest.headers || {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error || "Something went wrong.");
  return data as T;
}
