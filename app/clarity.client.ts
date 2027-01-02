"use client";

type ClarityCall = ["event", string] | ["set", string, string];

declare global {
  interface Window {
    clarity?: (...args: string[]) => void;
  }
}

const pending: ClarityCall[] = [];

function isStorefront(): boolean {
  return typeof window !== "undefined" && typeof window.location?.pathname === "string" && !window.location.pathname.startsWith("/admin");
}

function send(call: ClarityCall) {
  if (!isStorefront()) return;
  if (window.clarity) {
    window.clarity(...call);
  } else if (pending.length < 30) {
    pending.push(call);
  }
}

export function flushClarityEvents() {
  if (!isStorefront() || !window.clarity) return;
  for (const call of pending.splice(0)) window.clarity(...call);
}

export function trackClarityEvent(name: "ProductViewed" | "AddedToCart" | "CheckoutStarted" | "OrderSubmitted") {
  send(["event", name]);
}

export function tagClarityOrder(orderId: string, channel: "online" | "whatsapp") {
  // Internal identifiers only. Never send customer contact or address fields to Clarity.
  send(["set", "order_id", orderId]);
  send(["set", "order_channel", channel]);
}
