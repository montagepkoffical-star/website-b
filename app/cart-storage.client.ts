"use client";

import { useEffect, useState } from "react";

export const CART_STORAGE_KEY = "local-cart-v1";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readClientCartRaw(): string {
  try {
    return window.localStorage.getItem(CART_STORAGE_KEY) || "{}";
  } catch {
    return "{}";
  }
}

export function parseClientCart(raw: string): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([id, value]) =>
          UUID_PATTERN.test(id) &&
          Number.isInteger(value) &&
          Number(value) > 0 &&
          Number(value) <= 999,
      ),
    );
  } catch {
    return {};
  }
}

export function cartLinesFromRaw(raw: string): Array<{ variantId: string; quantity: number }> {
  return Object.entries(parseClientCart(raw)).map(([variantId, quantity]) => ({
    variantId,
    quantity,
  }));
}

export function writeClientCart(cart: Record<string, number>) {
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  window.dispatchEvent(new Event("cart-change"));
}

export function clearClientCart() {
  window.localStorage.removeItem(CART_STORAGE_KEY);
  window.dispatchEvent(new Event("cart-change"));
}

/**
 * Reads the cart from localStorage strictly after client mount.
 * Returns null during SSR/initial hydration so pages never quote an empty SSR fallback.
 */
export function useHydratedCartRaw(): string | null {
  const [raw, setRaw] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setRaw(readClientCartRaw());
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("cart-change", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("cart-change", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);

  return raw;
}
