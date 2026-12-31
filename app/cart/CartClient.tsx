"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, Truck, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  cartLinesFromRaw as linesFor,
  parseClientCart as parseCart,
  readClientCartRaw,
  useHydratedCartRaw as useCartRaw,
  writeClientCart as saveCart,
} from "../cart-storage.client";
import { formatMoney } from "../product-hero/utils";
import "./cart.css";

type CartLine = {
  productId?: string;
  variantId: string;
  quantity: number;
  sku?: string;
  name: string;
  slug: string;
  variant: string;
  variantSubtitle?: string | null;
  packSize?: number | null;
  packUnit?: string | null;
  totalUnits?: number | null;
  freeDelivery?: boolean;
  currency: string;
  priceMinor: number;
  basePriceMinor: number;
  lineTotalMinor: number;
  discountMinor: number;
  discountPercent: number;
  nextTier: { additional: number; percentOff: number } | null;
  image: { src: string; alt: string; width: number; height: number } | null;
  stock: number;
  available: boolean;
};
type Quote = {
  lines: CartLine[];
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor?: number;
  freeDelivery?: boolean;
  totalMinor: number;
  currency: string | null;
};
type Removed = { variantId: string; quantity: number; name: string };
function formatTotalUnits(line: Pick<CartLine, "totalUnits" | "packSize" | "packUnit" | "quantity">): string | null {
  const total = line.totalUnits ?? (line.packSize && line.packSize > 0 ? line.packSize * line.quantity : null);
  if (!total || total <= 0) return null;
  const rawUnit = line.packUnit?.trim() || "unit";
  const unit = total === 1 ? rawUnit : rawUnit.endsWith("s") ? rawUnit : `${rawUnit}s`;
  return `${total} ${unit}`;
}
async function getQuote(raw: string, signal?: AbortSignal): Promise<Quote> {
  const lines = linesFor(raw);
  if (!lines.length) return { lines: [], subtotalMinor: 0, discountMinor: 0, shippingMinor: 0, freeDelivery: false, totalMinor: 0, currency: null };
  const response = await fetch("/api/checkout/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines }), cache: "no-store", signal });
  const data = await response.json() as Quote & { message?: string };
  if (!response.ok) throw new Error(data.message || "Could not load your cart.");
  return data;
}

export default function CartClient() {
  const raw = useCartRaw();
  const router = useRouter();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [removed, setRemoved] = useState<Removed | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [showSticky, setShowSticky] = useState(false);
  const [retry, setRetry] = useState(0);
  const busy = useRef(false);
  const version = useRef(0);
  const mainCheckout = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (removed) undoButton.current?.focus(); }, [removed]);

  useEffect(() => {
    if (raw === null) return;
    const current = ++version.current;
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted && current === version.current) { setLoading(true); setError(""); } });
    void getQuote(raw, controller.signal)
      .then(data => { if (!controller.signal.aborted && current === version.current) { setQuote(data); setLoading(false); } })
      .catch(cause => { if (!controller.signal.aborted && current === version.current) { setError(cause instanceof Error ? cause.message : "Could not load your cart."); setLoading(false); } });
    return () => controller.abort();
  }, [raw, retry]);

  useEffect(() => {
    const node = mainCheckout.current;
    if (!node || !quote?.lines.length) return;
    const update = () => { const rect = node.getBoundingClientRect(); setShowSticky(rect.bottom < 0 || rect.top > window.innerHeight - 96); };
    update();
    const observer = new IntersectionObserver(update, { threshold: [0, 1] });
    observer.observe(node);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { observer.disconnect(); window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [quote]);

  const changeQuantity = useCallback(async (variantId: string, quantity: number, removal = false) => {
    if (busy.current || checkingOut) return false;
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 999) return false;
    busy.current = true; setPendingId(variantId); setError(""); setStatus(removal ? "Removing item…" : "Updating quantity…");
    const currentCart = parseCart(readClientCartRaw());
    const oldQuantity = currentCart[variantId] || 0;
    const line = quote?.lines.find(item => item.variantId === variantId);
    const nextCart = { ...currentCart };
    if (quantity === 0) delete nextCart[variantId]; else nextCart[variantId] = quantity;
    try {
      const nextQuote = await getQuote(JSON.stringify(nextCart));
      const changed = nextQuote.lines.find(item => item.variantId === variantId);
      if (quantity > 0 && (!changed?.available || !nextQuote.currency)) throw new Error(changed?.stock === 0 ? "This item is unavailable. Remove it or try again later." : `Only ${changed?.stock ?? 0} available. Reduce the quantity.`);
      saveCart(nextCart); setQuote(nextQuote);
      if (removal && oldQuantity > 0) { setRemoved({ variantId, quantity: oldQuantity, name: line?.name || "Item" }); setStatus(`${line?.name || "Item"} removed.`); }
      else { setRemoved(null); setStatus("Cart updated."); }
      return true;
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update cart. Try again."); setStatus(""); return false; }
    finally { busy.current = false; setPendingId(null); }
  }, [checkingOut, quote]);

  const undo = async () => { if (!removed || busy.current) return; const current = removed; setRemoved(null); const cart = parseCart(readClientCartRaw()); if (!await changeQuantity(current.variantId, (cart[current.variantId] || 0) + current.quantity)) setRemoved(current); };
  const proceed = async () => {
    if (busy.current || checkingOut || loading || !quote?.lines.length || quote.lines.some(line => !line.available) || !quote.currency) return;
    setCheckingOut(true); setError("");
    try {
      const fresh = await getQuote(readClientCartRaw());
      if (!fresh.lines.length || fresh.lines.some(line => !line.available) || !fresh.currency) { setQuote(fresh); throw new Error("Review unavailable items before checkout."); }
      if (fresh.totalMinor !== quote.totalMinor || fresh.discountMinor !== quote.discountMinor || (fresh.shippingMinor ?? 0) !== (quote.shippingMinor ?? 0)) { setQuote(fresh); throw new Error("Your cart total changed. Review the updated prices before checkout."); }
      router.push("/checkout");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not validate checkout. Try again."); setCheckingOut(false); }
  };
  const count = quote?.lines.reduce((sum, line) => sum + line.quantity, 0) || 0;
  const money = (minor: number) => quote?.currency ? formatMoney(minor, quote.currency) : "—";
  const shippingMinor = quote?.shippingMinor ?? 0;
  const allFreeDelivery = quote?.freeDelivery ?? (shippingMinor === 0 && !!quote?.lines.length && quote.lines.every(line => line.freeDelivery !== false));
  const hasFreeDeliveryLine = quote?.lines.some(line => line.freeDelivery === true) ?? false;
  const canCheckout = !!quote?.currency && count > 0 && !loading && !error && !pendingId && !checkingOut && quote.lines.every(line => line.available);
  return <main className={`cart-page${showSticky && count ? " cart-has-sticky" : ""}`}>
    <div className="cart-heading"><div><h1>Your cart</h1><p>{loading && !quote ? "Loading your cart…" : `${count} item${count === 1 ? "" : "s"} in your cart`}</p></div>{count > 0 && <Link href="/products" className="cart-top-link">Continue shopping <ArrowRight aria-hidden /></Link>}</div>
    {loading && !quote && <div className="cart-skeleton" role="status">Loading your cart and current prices…</div>}
    {error && <p className="cart-error" role="alert">{error} <button type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></p>}
    {!loading && quote && count === 0 && <div className="cart-empty"><span className="cart-empty-icon"><ShoppingBag aria-hidden /></span><h2>Your cart is empty</h2><p>Discover something you love and add it to your cart.</p><Link href="/products" className="cart-button cart-primary">EXPLORE PRODUCTS <ArrowRight aria-hidden /></Link><small><Truck aria-hidden /> Free delivery on eligible orders</small></div>}
    {quote && count > 0 && <div className="cart-grid"><div className="cart-items"><div className="cart-list-head"><span>PRODUCT</span><span>TOTAL</span></div><ul>{quote.lines.map(line => {
      const variantLabel = [line.variant, line.variantSubtitle].filter(Boolean).join(" · ");
      const unitsText = formatTotalUnits(line);
      return <li className="cart-row" key={line.variantId}>
      <div className="cart-thumb">{line.image ? <Image src={line.image.src} alt={line.image.alt} fill sizes="(max-width: 600px) 96px, 124px" /> : <ShoppingBag aria-hidden />}</div>
      <div className="cart-row-info"><Link className="cart-product-title" href={line.slug ? `/products/${line.slug}` : "/products"}>{line.name}</Link>{variantLabel && <span className="cart-variant">{variantLabel}</span>}{(unitsText || line.sku || line.freeDelivery) && <div className="cart-line-meta">{unitsText && <span>{unitsText}</span>}{line.sku && <span>SKU: {line.sku}</span>}{line.freeDelivery && <span className="cart-line-delivery">Free delivery</span>}</div>}<span className={line.available ? "cart-stock" : "cart-stock cart-stock-error"}>{line.available ? "In stock" : line.stock > 0 ? `Only ${line.stock} available` : "Unavailable"}</span><div className="cart-mobile-price"><strong>{money(line.lineTotalMinor)}</strong>{line.discountMinor > 0 && <del>{money(line.basePriceMinor * line.quantity)}</del>}<small>{money(line.priceMinor)} each</small></div>{line.discountMinor > 0 && <span className="cart-saving">SAVE {line.discountPercent}%</span>}
        <div className="cart-row-actions"><div className="cart-quantity"><button type="button" aria-label={`Decrease ${line.name} quantity`} disabled={!!pendingId || checkingOut || line.quantity <= 1} onClick={() => void changeQuantity(line.variantId, line.quantity - 1)}><Minus aria-hidden /></button><span aria-label={`Quantity ${line.quantity}`}>{pendingId === line.variantId ? "…" : line.quantity}</span><button type="button" aria-label={`Increase ${line.name} quantity`} disabled={!!pendingId || checkingOut || line.quantity >= line.stock} onClick={() => void changeQuantity(line.variantId, line.quantity + 1)}><Plus aria-hidden /></button></div><button type="button" className="cart-remove" aria-label={`Remove ${line.name}`} disabled={!!pendingId || checkingOut} onClick={() => void changeQuantity(line.variantId, 0, true)}><Trash2 aria-hidden /><span>Remove</span></button></div>
        {line.nextTier && <p className="cart-next-tier"><Tag aria-hidden /> Add {line.nextTier.additional} more to save {line.nextTier.percentOff}%.</p>}
      </div><div className="cart-desktop-price"><strong>{money(line.lineTotalMinor)}</strong>{line.discountMinor > 0 && <del>{money(line.basePriceMinor * line.quantity)}</del>}<small>{money(line.priceMinor)} each</small></div>
    </li>;
    })}</ul>{allFreeDelivery ? <p className="cart-delivery"><Truck aria-hidden /><span><strong>Free delivery</strong></span></p> : shippingMinor > 0 ? <p className="cart-delivery"><Truck aria-hidden /><span>Delivery: <strong>{money(shippingMinor)}</strong>{hasFreeDeliveryLine ? " (free delivery items marked above)" : ""}</span></p> : null}</div>
    <aside className="cart-summary"><div className="cart-summary-heading"><h2>Order summary</h2><span>{count} item{count === 1 ? "" : "s"}</span></div><dl><div><dt>Subtotal</dt><dd>{money(quote.subtotalMinor)}</dd></div>{quote.discountMinor > 0 && <div className="cart-discount"><dt>Quantity discount</dt><dd>−{money(quote.discountMinor)}</dd></div>}<div><dt>Delivery</dt><dd>{shippingMinor === 0 ? "Free" : money(shippingMinor)}</dd></div><div className="cart-total"><dt>Total <small>{quote.currency}</small></dt><dd>{money(quote.totalMinor)}</dd></div></dl>{quote.discountMinor > 0 && <p className="cart-saving-total"><Tag aria-hidden /> You’re saving {money(quote.discountMinor)}</p>}<button ref={mainCheckout} className="cart-button cart-primary" type="button" disabled={!canCheckout} onClick={() => void proceed()}>{checkingOut ? "VALIDATING CART…" : "PROCEED TO CHECKOUT"} <ArrowRight aria-hidden /></button><Link href="/products" className="cart-button cart-secondary">Continue shopping</Link>{allFreeDelivery ? <p className="cart-service"><Truck aria-hidden /> Free delivery</p> : shippingMinor > 0 ? <p className="cart-service"><Truck aria-hidden /> Delivery: {money(shippingMinor)}</p> : null}</aside></div>}
    {removed && <div className="cart-toast" role="status"><span>{removed.name} removed.</span><button ref={undoButton} type="button" onClick={() => void undo()}>Undo</button><button type="button" aria-label="Dismiss notification" onClick={() => setRemoved(null)}><X aria-hidden /></button></div>}
    {status && !removed && <p className="sr-only" role="status">{status}</p>}
    {quote && count > 0 && showSticky && <div className="cart-sticky"><div><small>Total · {count} item{count === 1 ? "" : "s"}</small><strong>{money(quote.totalMinor)}</strong></div><button type="button" className="cart-button cart-primary" disabled={!canCheckout} onClick={() => void proceed()}>CHECKOUT <ArrowRight aria-hidden /></button></div>}
  </main>;
}
