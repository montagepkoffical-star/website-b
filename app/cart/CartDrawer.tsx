"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, CircleAlert, LoaderCircle, Minus, Plus, ShoppingBag, Tag, Trash2, TriangleAlert, Truck, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { formatMoney } from "../product-hero/utils";
import "./drawer.css";

type Line = {
  productId?: string;
  variantId: string;
  quantity: number;
  sku?: string;
  name: string;
  variant: string;
  variantSubtitle?: string | null;
  packSize?: number | null;
  packUnit?: string | null;
  totalUnits?: number | null;
  freeDelivery?: boolean;
  image: { src: string; alt: string } | null;
  basePriceMinor: number;
  lineTotalMinor: number;
  discountMinor: number;
  discountPercent: number;
  nextTier: { additional: number; percentOff: number } | null;
  stock: number;
  available: boolean;
};
type Quote = {
  lines: Line[];
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor?: number;
  freeDelivery?: boolean;
  totalMinor: number;
  currency: string | null;
};
function formatTotalUnits(line: Pick<Line, "totalUnits" | "packSize" | "packUnit" | "quantity">): string | null {
  const total = line.totalUnits ?? (line.packSize && line.packSize > 0 ? line.packSize * line.quantity : null);
  if (!total || total <= 0) return null;
  const rawUnit = line.packUnit?.trim() || "unit";
  const unit = total === 1 ? rawUnit : rawUnit.endsWith("s") ? rawUnit : `${rawUnit}s`;
  return `${total} ${unit}`;
}
const key = "local-cart-v1";
const subscribe = (cb: () => void) => { window.addEventListener("cart-change", cb); window.addEventListener("storage", cb); return () => { window.removeEventListener("cart-change", cb); window.removeEventListener("storage", cb); }; };
const read = () => localStorage.getItem(key) || "{}";
function parse(raw: string): Record<string, number> { try { const value: unknown = JSON.parse(raw); if (!value || typeof value !== "object" || Array.isArray(value)) return {}; return Object.fromEntries(Object.entries(value).filter(([id, quantity]) => /^[a-f\d-]{36}$/i.test(id) && Number.isInteger(quantity) && Number(quantity) > 0 && Number(quantity) <= 999)); } catch { return {}; } }
async function quote(raw: string): Promise<Quote> { const lines = Object.entries(parse(raw)).map(([variantId, quantity]) => ({ variantId, quantity })); const response = await fetch("/api/checkout/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines }), cache: "no-store" }); if (!response.ok) throw new Error("Couldn't load your cart. Please try again."); return response.json() as Promise<Quote>; }

export default function CartDrawer() {
  const raw = useSyncExternalStore(subscribe, read, () => "{}");
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const destination = useRef<string | null>(null);
  const busy = useRef(false);
  const requestVersion = useRef(0);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [data, setData] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [issue, setIssue] = useState<{ id: string; target: number; remove: boolean; message: string } | null>(null);
  const [removed, setRemoved] = useState<{ id: string; quantity: number; name: string } | null>(null);
  const [success, setSuccess] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [retry, setRetry] = useState(0);
  const finishClose = useCallback(() => { const target = destination.current; dialog.current?.close(); setOpen(false); setClosing(false); setSuccess(false); setRemoved(null); destination.current = null; if (target) router.push(target); else returnFocus.current?.focus(); }, [router]);
  const close = useCallback((target?: string) => { if (closing) return; destination.current = target || null; if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { finishClose(); return; } setClosing(true); }, [closing, finishClose]);
  useEffect(() => { const onOpen = (event: Event) => { const trigger = (event as CustomEvent<{ trigger?: HTMLElement }>).detail?.trigger; returnFocus.current = trigger?.isConnected ? trigger : document.activeElement instanceof HTMLElement ? document.activeElement : null; destination.current = null; setClosing(false); setOpen(true); setSuccess(true); }; window.addEventListener("cart-drawer-open", onOpen); return () => window.removeEventListener("cart-drawer-open", onOpen); }, []);
  useEffect(() => { const node = dialog.current; if (open && node && !node.open) node.showModal(); }, [open]);
  useEffect(() => { if (!open) return; const current = ++requestVersion.current; queueMicrotask(() => { if (current === requestVersion.current) setLoading(true); }); void quote(raw).then(next => { if (current === requestVersion.current) { setData(next); setLoading(false); setError(""); } }).catch(() => { if (current === requestVersion.current) { setLoading(false); setError("Couldn't load your cart. Please try again."); } }); }, [open, raw, retry]);
  const change = async (id: string, quantity: number, remove = false): Promise<boolean> => { if (busy.current || checkingOut) return false; busy.current = true; setSuccess(false); setPending(id); setIssue(null); setError(""); const old = parse(read()); const line = data?.lines.find(item => item.variantId === id); const next = { ...old }; if (quantity === 0) delete next[id]; else next[id] = quantity; try { const verified = await quote(JSON.stringify(next)); const changed = verified.lines.find(item => item.variantId === id); if (quantity && (!changed?.available || !verified.currency)) throw new Error(changed?.stock === 0 ? "This product is no longer available." : `Only ${changed?.stock ?? 0} available.`); localStorage.setItem(key, JSON.stringify(next)); window.dispatchEvent(new Event("cart-change")); setData(verified); if (remove && old[id]) setRemoved({ id, quantity: old[id], name: line?.name || "Item" }); else setRemoved(null); return true; } catch (cause) { setIssue({ id, target: quantity, remove, message: cause instanceof Error ? cause.message : "Please try again." }); return false; } finally { busy.current = false; setPending(null); } };
  const undo = async () => { if (!removed) return; const item = removed; setRemoved(null); if (!await change(item.id, (parse(read())[item.id] || 0) + item.quantity)) setRemoved(item); };
  const checkout = async () => { if (busy.current || loading || checkingOut || !data?.lines.length) return; setCheckingOut(true); try { const fresh = await quote(read()); setData(fresh); if (!fresh.currency || fresh.lines.some(line => !line.available) || fresh.totalMinor !== data.totalMinor || (fresh.shippingMinor ?? 0) !== (data.shippingMinor ?? 0)) throw new Error("Review your updated cart before checkout."); close("/checkout"); } catch (cause) { setError(cause instanceof Error ? cause.message : "Couldn't validate checkout."); } finally { setCheckingOut(false); } };
  const count = data?.lines.reduce((sum, line) => sum + line.quantity, 0);
  const money = (value: number) => data?.currency ? formatMoney(value, data.currency) : "—";
  const shippingMinor = data?.shippingMinor ?? 0;
  const isFreeDelivery = data?.freeDelivery ?? (shippingMinor === 0 && !!data?.lines.length && data.lines.every(line => line.freeDelivery !== false));
  const valid = !!data?.currency && !!count && !loading && !pending && !checkingOut && !error && data.lines.every(line => line.available);
  return <dialog ref={dialog} className="cart-drawer" data-closing={closing || undefined} aria-labelledby="cart-drawer-title" onCancel={event => { event.preventDefault(); close(); }} onAnimationEnd={event => { if (event.target === dialog.current && closing) finishClose(); }} onClose={() => { setOpen(false); setClosing(false); setSuccess(false); setRemoved(null); }} onClick={event => { if (event.target === dialog.current) close(); }}><div className="cart-drawer-panel">
    <header className="cart-drawer-header"><h2 id="cart-drawer-title">Your cart{count === undefined ? "" : ` (${count})`}</h2><button type="button" aria-label="Close cart" onClick={() => close()}><X aria-hidden /></button></header>
    <div className="cart-drawer-scroll">
      {success && !loading && data && <p className="cart-drawer-success" role="status"><CheckCircle2 aria-hidden /> Successfully added to your cart</p>}
      {removed && <p className="cart-drawer-undo" role="status">{removed.name} removed. <button type="button" onClick={() => void undo()}>Undo</button><button type="button" aria-label="Dismiss notification" onClick={() => setRemoved(null)}><X aria-hidden /></button></p>}
      {error && <p className="cart-drawer-error" role="alert">{error} <button type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></p>}
      {loading && !data && <div className="cart-drawer-skeleton" role="status"><p><LoaderCircle aria-hidden /> Loading your cart…</p>{[0,1,2].map(index => <div className="cart-drawer-skeleton-row" aria-hidden key={index}><i /><span><i /><i /><i /><i /></span><i /></div>)}</div>}
      {!loading && !data && error && <div className="cart-drawer-empty"><ShoppingBag aria-hidden /><h3>Couldn&apos;t load your cart</h3><button type="button" onClick={() => setRetry(value => value + 1)}>Retry loading</button><button type="button" onClick={() => close()}>Continue shopping</button></div>}
      {!loading && data && !count && <div className="cart-drawer-empty"><span><ShoppingBag aria-hidden /></span><h3>Your cart is empty</h3><p>Add something you love to get started.</p><button type="button" onClick={() => close()}>Continue shopping</button></div>}
      {data && !!count && <ul className="cart-drawer-lines">{data.lines.map(line => {
        const variantLabel = [line.variant, line.variantSubtitle].filter(Boolean).join(" · ");
        const unitsText = formatTotalUnits(line);
        return <li key={line.variantId} className="cart-drawer-line"><div className="cart-drawer-image">{line.image ? <Image src={line.image.src} alt={line.image.alt} fill sizes="96px" /> : <ShoppingBag aria-hidden />}</div><div className="cart-drawer-detail"><strong>{line.name}</strong>{variantLabel && <span>{variantLabel}</span>}{(unitsText || line.sku || line.freeDelivery) && <div className="cart-drawer-meta">{unitsText && <span>{unitsText}</span>}{line.sku && <span>SKU: {line.sku}</span>}{line.freeDelivery && <b className="cart-drawer-delivery-badge">Free delivery</b>}</div>}<div className="cart-drawer-price"><strong>{pending === line.variantId ? "Updating…" : money(line.lineTotalMinor)}</strong>{line.discountMinor > 0 && <del>{money(line.basePriceMinor * line.quantity)}</del>}</div><div className="cart-drawer-controls"><div><button type="button" aria-label={`Decrease quantity of ${line.name}`} disabled={!!pending || line.quantity <= 1} onClick={() => void change(line.variantId, line.quantity - 1)}><Minus aria-hidden /></button><span>{pending === line.variantId ? <LoaderCircle className="cart-drawer-spin" aria-label="Updating quantity" /> : line.quantity}</span><button type="button" aria-label={`Increase quantity of ${line.name}`} disabled={!!pending || line.quantity >= line.stock} onClick={() => void change(line.variantId, line.quantity + 1)}><Plus aria-hidden /></button></div>{line.discountMinor > 0 && <b>SAVE {line.discountPercent}%</b>}</div>{pending === line.variantId && <small role="status">{parse(read())[line.variantId] ? "Updating quantity…" : "Removing item…"}</small>}{line.quantity >= line.stock && <small className="cart-drawer-limit">Only {line.stock} available</small>}</div><button className="cart-drawer-remove" type="button" aria-label={`Remove ${line.name}`} disabled={!!pending} onClick={() => void change(line.variantId, 0, true)}>{pending === line.variantId ? <LoaderCircle className="cart-drawer-spin" aria-hidden /> : <Trash2 aria-hidden />}</button>{line.nextTier && <div className="cart-drawer-tier"><p><Tag aria-hidden /><span><strong>Add {line.nextTier.additional} more to save {line.nextTier.percentOff}%</strong></span></p><button type="button" disabled={!!pending} onClick={() => void change(line.variantId, line.quantity + line.nextTier!.additional)}>+ ADD {line.nextTier.additional === 1 ? "ONE MORE" : `${line.nextTier.additional} MORE`}</button></div>}{!line.nextTier && line.discountPercent > 0 && <p className="cart-drawer-unlocked"><CheckCircle2 aria-hidden /> {line.discountPercent}% savings unlocked</p>}{!line.available && <div className="cart-drawer-issue" role="alert"><TriangleAlert aria-hidden /><span><strong>{line.stock ? `Only ${line.stock} available` : "This product is no longer available"}</strong><small>Stock has changed since you added this product.</small></span><button type="button" onClick={() => void change(line.variantId, Math.min(line.quantity, line.stock))}>{line.stock ? `UPDATE QUANTITY TO ${line.stock}` : "Remove product"}</button></div>}{issue?.id === line.variantId && <div className="cart-drawer-issue cart-drawer-issue-error" role="alert"><CircleAlert aria-hidden /><span><strong>{issue.remove ? "Couldn't remove product" : "Couldn't update quantity"}</strong><small>{issue.message}</small></span><button type="button" onClick={() => void change(issue.id, issue.target, issue.remove)}>{issue.remove ? "Retry removal" : "Retry update"}</button></div>}</li>;
      })}</ul>}
    </div>
    {data && !!count && <footer className="cart-drawer-footer"><div className="cart-drawer-summary"><div><span>Subtotal</span><span>{money(data.subtotalMinor)}</span></div>{data.discountMinor > 0 && <div className="cart-drawer-discount"><span>Quantity discount</span><span>−{money(data.discountMinor)}</span></div>}<div><span>Delivery</span><span>{shippingMinor === 0 ? "Free" : money(shippingMinor)}</span></div><div className="cart-drawer-total"><strong>Total</strong><strong>{money(data.totalMinor)}</strong></div>{data.discountMinor > 0 && <p><Tag aria-hidden /> You’re saving {money(data.discountMinor)}</p>}{isFreeDelivery && <p className="cart-drawer-free"><Truck aria-hidden /> Free delivery</p>}</div><button className="cart-drawer-checkout" type="button" disabled={!valid} onClick={() => void checkout()}>{checkingOut ? "VALIDATING CART…" : "PROCEED TO CHECKOUT"}<ArrowRight aria-hidden /></button><Link className="cart-drawer-view" href="/cart" onClick={event => { event.preventDefault(); close("/cart"); }}>VIEW CART</Link><button className="cart-drawer-continue" type="button" onClick={() => close()}>Continue shopping</button></footer>}
  </div></dialog>;
}
