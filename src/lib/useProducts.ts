import { useEffect, useState } from "react";
import { api, type Product } from "./api";

let cache: Product[] | null = null;

export function useProducts() {
  const [products, setProducts] = useState<Product[] | null>(cache);
  useEffect(() => {
    api<{ products: Product[] }>("/products").then((r) => {
      cache = r.products;
      setProducts(r.products);
    });
  }, []);
  return products;
}

export function useProduct(slug: string) {
  const all = useProducts();
  const [one, setOne] = useState<Product | null | undefined>(undefined);
  useEffect(() => {
    api<{ product: Product }>(`/products/${slug}`)
      .then((r) => setOne(r.product))
      .catch(() => setOne(null));
  }, [slug]);
  return one === undefined ? all?.find((p) => p.slug === slug) : one;
}
