"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { formatMoney } from "../product-hero/utils";
import "./checkout.css";

type Line = { variantId: string; quantity: number; name: string; slug: string; variant: string; currency: string; priceMinor: number; stock: number; available: boolean };
type Quote = { lines: Line[]; subtotalMinor: number; discountMinor: number; totalMinor: number; currency: string | null };
type Confirmation = { orderId: string; orderNumber: number; totalMinor: number; currency: string; whatsappUrl: string | null };
function savedClick() { try { return JSON.parse(sessionStorage.getItem("meta-click-v1") || "null"); } catch { return null; } }
function useCartRaw() { return useSyncExternalStore(callback => { window.addEventListener("storage", callback); window.addEventListener("cart-change", callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener("cart-change", callback); }; }, () => localStorage.getItem("local-cart-v1") || "{}", () => "{}"); }
function readLines(raw: string) { try { const cart = JSON.parse(raw) as Record<string, number>; return Object.entries(cart).filter(([id, quantity]) => /^[0-9a-f-]{36}$/i.test(id) && Number.isInteger(quantity) && quantity > 0).map(([variantId, quantity]) => ({ variantId, quantity })); } catch { return []; } }
export default function CheckoutClient() {
  const raw = useCartRaw();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState<"online" | "whatsapp" | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const requestKey = useRef<string | null>(null);
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (!checkoutTracked.current && quote?.currency && quote.lines.length && !loading) {
      checkoutTracked.current = true;
      window.fbq?.("track", "InitiateCheckout", { currency: quote.currency, value: quote.totalMinor / 100,
        num_items: quote.lines.reduce((sum, line) => sum + line.quantity, 0) });
    }
  }, [quote, loading]);
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { const response = await fetch("/api/checkout/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines: readLines(raw) }), cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.message || "Could not load cart"); setQuote(data); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load cart"); }
    finally { setLoading(false); }
  }, [raw]);
  useEffect(() => { const task = queueMicrotask(() => void refresh()); return () => { void task; }; }, [refresh]);
  function update(id: string, quantity: number) { const cart = Object.fromEntries(readLines(raw).map(line => [line.variantId, line.quantity])); if (quantity > 0) cart[id] = quantity; else delete cart[id]; localStorage.setItem("local-cart-v1", JSON.stringify(cart)); window.dispatchEvent(new Event("cart-change")); }
  async function submit(event: React.FormEvent<HTMLFormElement>, channel: "online" | "whatsapp") {
    event.preventDefault(); if (processing || loading || !quote?.lines.length) return;
    if (quote.lines.some(line => !line.available) || !quote.currency) { setError("Review unavailable items before ordering."); return; }
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const fields = Object.fromEntries(new FormData(form).entries());
    setProcessing(channel); setError("");
    try { requestKey.current ??= crypto.randomUUID(); const response = await fetch("/api/checkout/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ channel, lines: readLines(raw), quoteTotalMinor: quote.totalMinor, fields, idempotencyKey: requestKey.current, click: savedClick() }) }); const data = await response.json(); if (!response.ok) throw new Error(data.message || "Order could not be saved"); const saved = data as Confirmation; window.fbq?.("trackCustom", "OrderSubmitted", { order_id: String(saved.orderNumber) }, { eventID: `submitted-${saved.orderId}` }); setConfirmation(saved); localStorage.removeItem("local-cart-v1"); window.dispatchEvent(new Event("cart-change")); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Order could not be saved. Please retry."); setProcessing(null); }
  }
  const money = (minor: number) => quote?.currency ? formatMoney(minor, quote.currency) : "—";
  const count = quote?.lines.reduce((sum, line) => sum + line.quantity, 0) || 0;
  if (confirmation) return <main className="checkout"><div className="checkout-empty"><h1>Order saved</h1><p>Order #{confirmation.orderNumber} has been saved. We will confirm it with you before fulfillment.</p><p>Total: {formatMoney(confirmation.totalMinor, confirmation.currency)}</p>{confirmation.whatsappUrl && <a href={confirmation.whatsappUrl} target="_blank" rel="noopener noreferrer">Continue to WhatsApp</a>}<Link href="/products">Continue shopping</Link></div></main>;
  return <main className="checkout"><h1>Checkout</h1>{loading && <p role="status">Loading your cart and current prices…</p>}{error && <p className="checkout-error" role="alert">{error} <button onClick={() => void refresh()}>Retry cart</button></p>}{!loading && quote && !count && <div className="checkout-empty"><h2>Your cart is empty</h2><p>Find something you love to get started.</p><Link href="/products">Shop all products</Link></div>}{quote && count > 0 && <form onSubmit={event => void submit(event, "online")}><div className="checkout-grid"><div className="checkout-main"><section><div className="checkout-section-head"><h2>Your items ({count})</h2><Link href="/products">Continue shopping</Link></div>{quote.lines.map(line => <div className="checkout-line" key={line.variantId}><div className="checkout-line-copy"><Link href={line.slug ? `/products/${line.slug}` : "/products"}><strong>{line.name}</strong></Link><span>{line.variant}</span><small className={line.available ? "checkout-stock" : "checkout-error-text"}>{line.available ? "In stock" : `Unavailable at this quantity`}</small></div><div className="checkout-qty"><button type="button" aria-label={`Decrease ${line.name} quantity`} disabled={processing !== null || loading} onClick={() => update(line.variantId, line.quantity - 1)}>−</button><span>{line.quantity}</span><button type="button" aria-label={`Increase ${line.name} quantity`} disabled={processing !== null || loading || line.quantity >= line.stock} onClick={() => update(line.variantId, line.quantity + 1)}>+</button></div><strong>{money(line.priceMinor * line.quantity)}</strong><button className="checkout-remove" type="button" onClick={() => update(line.variantId, 0)} aria-label={`Remove ${line.name}`}>Remove</button></div>)}</section><section><h2>Contact information</h2><div className="checkout-fields"><label>Email address <span>*</span><input name="email" type="email" autoComplete="email" maxLength={254} required /></label><label>Phone number <span>*</span><input name="phone" type="tel" inputMode="tel" autoComplete="tel" minLength={13} maxLength={13} pattern="[+]923[0-9]{9}" placeholder="+923001234567" title="Enter a Pakistani mobile number like +923001234567" required /></label></div></section><section><h2>Delivery address</h2><div className="checkout-fields"><label className="wide">Full name <span>*</span><input name="fullName" autoComplete="name" maxLength={120} required /></label><label className="wide">Street address <span>*</span><input name="street" autoComplete="address-line1" maxLength={200} required /></label><label>City <span>*</span><input name="city" autoComplete="address-level2" maxLength={100} required /></label><label>Postal code <span>*</span><input name="postalCode" autoComplete="postal-code" maxLength={30} required /></label><label className="wide">Country / Region <span>*</span><input name="country" autoComplete="country-name" maxLength={100} required /></label><label className="wide">Apartment, floor or other details <input name="address2" autoComplete="address-line2" maxLength={200} /></label></div></section></div><aside className="checkout-summary"><div className="checkout-section-head"><h2>Order summary</h2><span>{count} items</span></div><p className="checkout-free">Free delivery on every order</p><dl><div><dt>Subtotal</dt><dd>{money(quote.subtotalMinor)}</dd></div>{quote.discountMinor > 0 && <div><dt>Quantity discount</dt><dd>−{money(quote.discountMinor)}</dd></div>}<div><dt>Delivery</dt><dd>Free</dd></div><div className="checkout-total"><dt>Total</dt><dd>{money(quote.totalMinor)}</dd></div></dl><button className="checkout-primary" disabled={!!processing || loading || quote.lines.some(line => !line.available) || !quote.currency}>{processing === "online" ? "PLACING ORDER…" : "ORDER NOW"}</button><p className="checkout-or">OR</p><button type="button" className="checkout-secondary" disabled={!!processing || loading || quote.lines.some(line => !line.available) || !quote.currency} onClick={event => { const form = event.currentTarget.form; if (form?.reportValidity()) void submit({ preventDefault() {}, currentTarget: form } as React.FormEvent<HTMLFormElement>, "whatsapp"); }}>{processing === "whatsapp" ? "PREPARING ORDER…" : "Order on WhatsApp"}</button><p className="checkout-help">Your request is saved before you continue to WhatsApp. Opening chat does not confirm the order.</p></aside></div></form>}</main>;
}



