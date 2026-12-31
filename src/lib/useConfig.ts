import { useEffect, useState } from "react";
import { api } from "./api";

export type Preorder = { target: number; sold: number; close_at: number; delivery_text: string; closed: boolean };
import type { Pack } from "./store";
export type Config = {
  packages: Pack[];
  googleAuth?: boolean;
  socialProof?: boolean;
  delivery_note?: string; paymentMode: string; shipping_sen: number; free_shipping_min_sen: number; commission_per_unit_sen: number; preorder: Preorder | null };

let cache: Config | null = null;

export function useConfig() {
  const [cfg, setCfg] = useState<Config | null>(cache);
  useEffect(() => {
    api<Config>("/config").then((c) => {
      cache = c;
      setCfg(c);
    });
  }, []);
  return cfg;
}

export const closeDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-MY", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
