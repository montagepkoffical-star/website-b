"use client";

import { useSyncExternalStore } from "react";
import { trackClarityEvent } from "./clarity.client.ts";

const key = "local-cart-v1";
const pending = new Set<string>();
let cachedRaw = "";
let cachedCart: Record<string, number> = {};

function readCart() {
  const raw = localStorage.getItem(key) || "{}";
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const value = JSON.parse(raw);
      cachedCart = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch { cachedCart = {}; }
  }
  return cachedCart;
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("cart-change", callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener("cart-change", callback); };
}
function notify() { window.dispatchEvent(new Event("cart-change")); }
export function useCartQuantity(variantId?: string) {
  const cart = useSyncExternalStore(subscribe, readCart, () => cachedCart);
  const value = variantId ? cart[variantId] : 0;
  return Number.isInteger(value) && value > 0 ? value : 0;
}
export function cartQuantity(variantId: string) {
  const value = readCart()[variantId];
  return Number.isInteger(value) && value > 0 ? value : 0;
}
export function isAdding(variantId: string) { return pending.has(variantId); }
export function useAdding(variantId?: string) {
  return useSyncExternalStore(subscribe, () => !!variantId && pending.has(variantId), () => false);
}
export type AddToCartTracking = {
  currency?: string;
  valueMinor?: number;
};

export async function addLocalCartUnit(
  variantId: string,
  displayedPriceMinor: number,
  tracking?: AddToCartTracking,
) {
  return addLocalCartQuantity(variantId, 1, displayedPriceMinor, tracking);
}
export async function addLocalCartQuantity(
  variantId: string,
  quantity: number,
  displayedPriceMinor: number,
  tracking?: AddToCartTracking,
) {
  if (pending.has(variantId)) return { kind: "busy" as const };
  pending.add(variantId);
  notify();
  try {
    if (!navigator.onLine) return { kind: "error" as const, message: "You appear to be offline. Reconnect and try again." };
    const response = await fetch("/api/cart/validate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ variantId, quantity, existingQuantity: cartQuantity(variantId), displayedPriceMinor }) });
    const result = await response.json() as { ok?: boolean; code?: string; message?: string };
    if (!response.ok || !result.ok) return { kind: "error" as const, code: result.code, message: result.message || "Couldn't add item. Please try again." };
    const next = { ...readCart(), [variantId]: cartQuantity(variantId) + quantity };
    localStorage.setItem(key, JSON.stringify(next));
    const itemPrice =
      tracking?.valueMinor !== undefined
        ? Number((tracking.valueMinor / quantity / 100).toFixed(2))
        : undefined;
    window.fbq?.("track", "AddToCart", {
      content_ids: [variantId],
      content_type: "product",
      contents: [
        {
          id: variantId,
          quantity,
          ...(itemPrice !== undefined ? { item_price: itemPrice } : {}),
        },
      ],
      ...(tracking?.currency ? { currency: tracking.currency } : {}),
      ...(tracking?.valueMinor !== undefined ? { value: tracking.valueMinor / 100 } : {}),
    });
    trackClarityEvent("AddedToCart");
    notify();
    return { kind: "success" as const, quantity: next[variantId] };
  } catch {
    return { kind: "error" as const, message: "Couldn't confirm the item. Check your connection and try again." };
  } finally { pending.delete(variantId); notify(); }
}
export function openCartDrawer(trigger?: HTMLElement | null) {
  window.dispatchEvent(new CustomEvent("cart-drawer-open", { detail: { trigger } }));
}
