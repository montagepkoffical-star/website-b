"use client";

import { Check, CheckCircle2, CircleAlert, Copy, LoaderCircle, PhoneCall, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import DeliveryDetails from "./DeliveryDetails";
import { checkCoupon } from "./coupon";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  cartLinesFromRaw as readLines,
  clearClientCart,
  readClientCartRaw,
  useHydratedCartRaw as useCartRaw,
  writeClientCart,
} from "../cart-storage.client";
import { formatMoney } from "../product-hero/utils";
import { tagClarityOrder, trackClarityEvent } from "../clarity.client";
import { applyPixelAdvancedMatching, readMetaClickContext, readUtmAttribution } from "../meta-attribution.client";
import { formatPakistaniNationalPhoneInput, normalizePakistaniPhoneForOrder } from "./phone";
import "./checkout.css";

type Line = {
  image?: { src: string; alt: string; width: number; height: number } | null;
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
  stock: number;
  available: boolean;
};
type Quote = {
  lines: Line[];
  subtotalMinor: number;
  discountMinor: number;
  couponDiscountMinor?: number;
  appliedCoupons?: { code: string; kind: string; discountMinor: number }[];
  shippingMinor?: number;
  freeDelivery?: boolean;
  totalMinor: number;
  currency: string | null;
};
type Confirmation = { orderId: string; orderNumber: number; totalMinor: number; currency: string; whatsappUrl: string | null };
function formatTotalUnits(line: Pick<Line, "totalUnits" | "packSize" | "packUnit" | "quantity">): string | null {
  const total = line.totalUnits ?? (line.packSize && line.packSize > 0 ? line.packSize * line.quantity : null);
  if (!total || total <= 0) return null;
  const rawUnit = line.packUnit?.trim() || "unit";
  const unit = total === 1 ? rawUnit : rawUnit.endsWith("s") ? rawUnit : `${rawUnit}s`;
  return `${total} ${unit}`;
}
export default function CheckoutClient() {
  const raw = useCartRaw();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [orderError, setOrderError] = useState("");
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState<"online" | "whatsapp" | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const requestKey = useRef<string | null>(null);
  const quoteVersion = useRef(0);
  const checkoutTracked = useRef(false);
  const modalActionRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!checkoutTracked.current && quote?.currency && quote.lines.length && !loading) {
      checkoutTracked.current = true;
      window.fbq?.("track", "InitiateCheckout", {
        content_ids: quote.lines.map(line => line.variantId),
        content_type: "product",
        contents: quote.lines.map(line => ({
          id: line.variantId,
          quantity: line.quantity,
          item_price: Number((line.lineTotalMinor / line.quantity / 100).toFixed(2)),
        })),
        currency: quote.currency,
        value: quote.totalMinor / 100,
        num_items: quote.lines.reduce((sum, line) => sum + line.quantity, 0),
      });
      trackClarityEvent("CheckoutStarted");
    }
  }, [quote, loading]);
  useEffect(() => {
    if (!modalOpen) return;
    modalActionRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setModalOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (raw === null) return;
    const version = ++quoteVersion.current;
    const lines = readLines(raw);
    if (!lines.length) {
      setQuote({ lines: [], subtotalMinor: 0, discountMinor: 0, shippingMinor: 0, freeDelivery: false, totalMinor: 0, currency: null });
      setError("");
      setLoading(false);
      return;
    }
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/checkout/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines, codes }), cache: "no-store", signal });
      const data = await response.json();
      if (!response.ok && data.errorType === "coupon" && codes.length) {
        if (!signal?.aborted && version === quoteVersion.current) {
          setCouponError(`${data.message || "Coupon is unavailable."} You can still order.`);
          const fallback = await fetch("/api/checkout/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines, codes: [] }), cache: "no-store", signal });
          const fallbackQuote = await fallback.json();
          if (!fallback.ok) throw new Error(fallbackQuote.message || "Could not load cart");
          if (!signal?.aborted && version === quoteVersion.current) {
            setQuote(fallbackQuote);
            setCodes([]);
            requestKey.current = null;
          }
        }
        return;
      }
      if (!response.ok) throw new Error(data.message || "Could not load cart");
      if (!signal?.aborted && version === quoteVersion.current) setQuote(data);
    }
    catch (cause) {
      if (!signal?.aborted && version === quoteVersion.current) setError(cause instanceof Error ? cause.message : "Could not load cart");
    }
    finally {
      if (!signal?.aborted && version === quoteVersion.current) setLoading(false);
    }
  }, [raw, codes]);
  useEffect(() => {
    if (raw === null) return;
    const controller = new AbortController();
    const task = queueMicrotask(() => void refresh(controller.signal));
    return () => { void task; controller.abort(); };
  }, [raw, refresh]);
  async function applyCoupon() {
    if (loading || processing || raw === null) return;
    const version = ++quoteVersion.current;
    setCouponError("");
    setLoading(true);
    const result = await checkCoupon<Quote>(readLines(raw), codes, couponInput);
    if (version !== quoteVersion.current) return;
    if (result.ok) {
      setQuote(result.quote);
      setCodes(result.codes);
      setCouponInput("");
      requestKey.current = null;
    } else {
      setCouponError(result.message);
    }
    setLoading(false);
  }
  function update(id: string, quantity: number) {
    const cart = Object.fromEntries(readLines(raw ?? readClientCartRaw()).map(line => [line.variantId, line.quantity]));
    if (quantity > 0) cart[id] = quantity; else delete cart[id];
    writeClientCart(cart);
  }
  async function copyOrderId(orderNumber: number) {
    try {
      await navigator.clipboard.writeText(`#${orderNumber}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  function handlePhoneChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const rawValue = input.value;
    const selectionStart = input.selectionStart ?? rawValue.length;
    const digitsBeforeCursor = rawValue.slice(0, selectionStart).replace(/\D/g, "").length;
    const formatted = formatPakistaniNationalPhoneInput(rawValue);
    setPhoneInput(formatted);
    input.setCustomValidity("");
    requestAnimationFrame(() => {
      if (document.activeElement !== input) return;
      let digitsSeen = 0;
      let nextCursor = formatted.length;
      for (let i = 0; i < formatted.length; i++) {
        if (/\d/.test(formatted[i])) digitsSeen++;
        if (digitsSeen >= digitsBeforeCursor) {
          nextCursor = digitsBeforeCursor === 0 ? 0 : i + 1;
          break;
        }
      }
      input.setSelectionRange(nextCursor, nextCursor);
    });
  }
  function validateForm(form: HTMLFormElement): boolean {
    const fields = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".checkout-fields input, .checkout-fields select"));
    for (const field of fields) {
      field.setCustomValidity(field.required && !field.value.trim() ? "This field is required." : "");
    }
    setValidationAttempted(true);
    const invalid = fields.filter(field => !field.checkValidity());
    setFieldErrors(Object.fromEntries(invalid.map(field => [field.name, field.validity.valueMissing || !field.value.trim() ? "This field is required." : field.name === "email" ? "Enter a valid email address." : field.name === "phone" ? "Enter a valid Pakistani mobile number." : "Check this field."])));
    const firstInvalid = invalid[0];
    if (firstInvalid) {
      setValidationError("Complete the highlighted fields to place your order.");
      requestAnimationFrame(() => {
        firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
        firstInvalid.focus({ preventScroll: true });
      });
      return false;
    }
    setValidationError("");
    return true;
  }
  function handleFieldChange(event: React.ChangeEvent<HTMLFormElement>) {
    if (!validationAttempted) return;
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement) || !field.closest(".checkout-fields")) return;
    field.setCustomValidity(field.required && !field.value.trim() ? "This field is required." : "");
    setFieldErrors(previous => ({ ...previous, [field.name]: field.validity.valid ? "" : field.validationMessage }));
    if (event.currentTarget.checkValidity()) setValidationError("");
  }
  async function submit(event: React.FormEvent<HTMLFormElement>, channel: "online" | "whatsapp") {
    event.preventDefault(); if (processing || loading || error || !quote?.lines.length) return;
    if (quote.lines.some(line => !line.available) || !quote.currency) { setError("Review unavailable items before ordering."); return; }
    const form = event.currentTarget;
    if (!validateForm(form)) return;
    const fields = Object.fromEntries(new FormData(form).entries());
    fields.fullName = `${String(fields.firstName).trim()} ${String(fields.lastName).trim()}`;
    const normalizedPhone = normalizePakistaniPhoneForOrder(typeof fields.phone === "string" ? `+92${fields.phone}` : "");
    if (!normalizedPhone) {
      const phoneField = form.elements.namedItem("phone");
      if (phoneField instanceof HTMLInputElement) {
        phoneField.setCustomValidity("Enter your Pakistani mobile number like 313-9313848");
        setValidationError("Enter a Pakistani mobile number in the highlighted field.");
        requestAnimationFrame(() => {
          phoneField.scrollIntoView({ behavior: "smooth", block: "center" });
          phoneField.focus({ preventScroll: true });
        });
      } else {
        setError("Enter your Pakistani mobile number like 313-9313848.");
      }
      return;
    }
    fields.phone = normalizedPhone;
    setProcessing(channel); setOrderError("");
    try {
      requestKey.current ??= crypto.randomUUID();
      const lines = readLines(raw ?? readClientCartRaw());
      const click = readMetaClickContext();
      const utm = readUtmAttribution();
      const response = await fetch("/api/checkout/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ channel, lines, quoteTotalMinor: quote.totalMinor, fields, idempotencyKey: requestKey.current, codes, click, utm }) });
      const data = await response.json();
      if (!response.ok && data.errorType === "coupon") {
        setCouponError(`${data.message || "Coupon is unavailable."} You can still order.`);
        setLoading(true);
        setCodes([]);
        requestKey.current = null;
        setProcessing(null);
        return;
      }
      if (!response.ok && data.field === "email") {
        setFieldErrors(previous => ({ ...previous, email: data.message }));
        const emailField = form.elements.namedItem("email");
        if (emailField instanceof HTMLInputElement) {
          emailField.scrollIntoView({ behavior: "smooth", block: "center" });
          emailField.focus({ preventScroll: true });
        }
      }
      if (!response.ok) throw new Error(data.message || "Order could not be saved");
      const saved = data as Confirmation;
      applyPixelAdvancedMatching({
        email: typeof fields.email === "string" ? fields.email : undefined,
        phone: typeof fields.phone === "string" ? fields.phone : undefined,
        fullName: typeof fields.fullName === "string" ? fields.fullName : undefined,
        city: typeof fields.city === "string" ? fields.city : undefined,
        province: typeof fields.province === "string" ? fields.province : undefined,
        postalCode: typeof fields.postalCode === "string" ? fields.postalCode : undefined,
        country: typeof fields.country === "string" ? fields.country : undefined,
      });
      window.fbq?.("trackCustom", "OrderSubmitted", { order_id: String(saved.orderNumber) }, { eventID: `submitted-${saved.orderId}` });
      tagClarityOrder(saved.orderId, channel);
      trackClarityEvent("OrderSubmitted");
      setConfirmation(saved);
      setModalOpen(true);
      setProcessing(null);
      clearClientCart();
    }
    catch (cause) { setOrderError(cause instanceof Error ? cause.message : "Order could not be saved. Please retry."); setProcessing(null); }
  }
  const money = (minor: number) => quote?.currency ? formatMoney(minor, quote.currency) : "—";
  const count = quote?.lines.reduce((sum, line) => sum + line.quantity, 0) || 0;
  const shippingMinor = quote?.shippingMinor ?? 0;
  const isFreeDelivery = quote?.freeDelivery ?? (shippingMinor === 0 && !!quote?.lines.length && quote.lines.every(line => line.freeDelivery !== false));
  if (confirmation) {
    return (
      <main className="checkout">
        <div className="checkout-receipt">
          <span className="checkout-modal-eyebrow">Order saved</span>
          <h1>Thank you for ordering!</h1>
          <p>Order <strong>#{confirmation.orderNumber}</strong> has been received. We will send a confirmation via your phone number shortly, so please wait patiently.</p>
          <p>Total: <strong>{formatMoney(confirmation.totalMinor, confirmation.currency)}</strong> (Cash on Delivery)</p>
          <div className="checkout-receipt-actions">
            {confirmation.whatsappUrl && <a className="checkout-primary" href={confirmation.whatsappUrl} target="_blank" rel="noopener noreferrer">Continue to WhatsApp</a>}
            <Link className={confirmation.whatsappUrl ? "checkout-secondary" : "checkout-primary"} href="/products">Continue shopping</Link>
            {!modalOpen && <button type="button" className="checkout-modal-dismiss" onClick={() => setModalOpen(true)}>Show confirmation popup</button>}
          </div>
        </div>
        {modalOpen && (
          <div className="checkout-modal-backdrop" onClick={event => { if (event.target === event.currentTarget) setModalOpen(false); }}>
            <div className="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-success-title">
              <button type="button" className="checkout-modal-close" aria-label="Close confirmation popup" onClick={() => setModalOpen(false)}>
                <X size={18} aria-hidden />
              </button>
              <div className="checkout-modal-badge" aria-hidden>
                <CheckCircle2 size={32} />
              </div>
              <span className="checkout-modal-eyebrow">Order received</span>
              <h2 id="checkout-success-title">Thank you for ordering!</h2>
              <p className="checkout-modal-lead">Your order has been placed successfully.</p>
              <div className="checkout-order-id-box">
                <div>
                  <small>Your Order ID</small>
                  <strong>#{confirmation.orderNumber}</strong>
                </div>
                <button type="button" className="checkout-copy-btn" onClick={() => void copyOrderId(confirmation.orderNumber)}>
                  {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
                  {copied ? "Copied" : "Copy ID"}
                </button>
              </div>
              <div className="checkout-phone-note">
                <PhoneCall size={18} aria-hidden />
                <span>We will send a confirmation via your phone number shortly, so please wait patiently.</span>
              </div>
              <div className="checkout-modal-total">
                <span>Total (COD)</span>
                <strong>{formatMoney(confirmation.totalMinor, confirmation.currency)}</strong>
              </div>
              <div className="checkout-modal-actions">
                {confirmation.whatsappUrl ? (
                  <a ref={modalActionRef} className="checkout-primary" href={confirmation.whatsappUrl} target="_blank" rel="noopener noreferrer">Continue to WhatsApp</a>
                ) : (
                  <Link ref={modalActionRef} className="checkout-primary" href="/products">Continue shopping</Link>
                )}
                {confirmation.whatsappUrl && <Link className="checkout-secondary" href="/products">Continue shopping</Link>}
                <button type="button" className="checkout-modal-dismiss" onClick={() => setModalOpen(false)}>Dismiss popup</button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  }
  return (
    <main className="checkout">
      <h1>Checkout</h1>
      {loading && <p role="status">Loading your cart and current prices…</p>}
      {error && (
        <div className="checkout-error" role="alert">
          <CircleAlert size={20} aria-hidden />
          <span>{error}</span>
          <button type="button" onClick={() => void refresh()}>Retry cart</button>
        </div>
      )}
      {!loading && quote && !count && (
        <div className="checkout-empty">
          <h2>Your cart is empty</h2>
          <p>Find something you love to get started.</p>
          <Link href="/products">Shop all products</Link>
        </div>
      )}
      {quote && count > 0 && (
        <form noValidate aria-busy={processing !== null} data-validation-attempted={validationAttempted ? "true" : undefined} onChange={handleFieldChange} onSubmit={event => void submit(event, "online")}>
          {validationError && <div className="checkout-validation-error" role="alert"><CircleAlert size={20} aria-hidden /><span>{validationError}</span></div>}
          <div className="checkout-grid">
            <div className="checkout-main">
              <section className="checkout-order-card">
                <div className="checkout-section-head">
                  <h2>Your order <span className="checkout-item-count">{count} item{count === 1 ? "" : "s"}</span></h2>
                  <Link href="/products">Continue shopping</Link>
                </div>
                {quote.lines.map(line => {
                  const variantLabel = line.variant || line.variantSubtitle;
                  const unitsText = formatTotalUnits(line);
                  return (
                    <div className="checkout-line" key={line.variantId}>
                      <div className="checkout-thumbnail">{line.image ? <Image src={line.image.src} alt={line.image.alt} width={line.image.width} height={line.image.height} sizes="96px" /> : <span aria-hidden="true">□</span>}</div>
                      <div className="checkout-line-copy">
                        <Link href={line.slug ? `/products/${line.slug}` : "/products"}>
                          <strong>{line.name}</strong>
                        </Link>
                        {variantLabel && <span>{variantLabel}</span>}
                        {!variantLabel && unitsText && <span>{unitsText}</span>}
                        {!line.available && <small className="checkout-error-text">Unavailable at this quantity</small>}
                      </div>
                      <div className="checkout-qty">
                        <button type="button" aria-label={`Decrease ${line.name} quantity`} disabled={processing !== null || loading} onClick={() => update(line.variantId, line.quantity - 1)}>−</button>
                        <span>{line.quantity}</span>
                        <button type="button" aria-label={`Increase ${line.name} quantity`} disabled={processing !== null || loading || line.quantity >= line.stock} onClick={() => update(line.variantId, line.quantity + 1)}>+</button>
                      </div>
                      <div className="checkout-line-price">
                        <strong>{money(line.lineTotalMinor)}</strong>
                        {line.discountMinor > 0 && <del>{money(line.basePriceMinor * line.quantity)}</del>}
                        {line.discountMinor > 0 && <span className="checkout-line-saving">SAVE {line.discountPercent}%</span>}
                      </div>
                      <button className="checkout-remove" type="button" disabled={processing !== null} onClick={() => update(line.variantId, 0)} aria-label={`Remove ${line.name}`}>Remove</button>
                    </div>
                  );
                })}
              </section>

              <DeliveryDetails disabled={processing !== null} phoneInput={phoneInput} onPhoneChange={handlePhoneChange} errors={fieldErrors} />
            </div>

            <aside className="checkout-summary">
              <div className="checkout-section-head">
                <h2>Order summary</h2>
                <span>{count} item{count === 1 ? "" : "s"}</span>
              </div>
              {isFreeDelivery && <p className="checkout-free">Free delivery</p>}
              <dl>
                <div>
                  <dt>Subtotal</dt>
                  <dd>{money(quote.subtotalMinor)}</dd>
                </div>
                {quote.discountMinor > 0 && (
                  <div>
                    <dt>Quantity discount</dt>
                    <dd>−{money(quote.discountMinor)}</dd>
                  </div>
                )}
                {quote.appliedCoupons?.map(coupon => (
                  <div key={coupon.code} className="checkout-coupon-saving">
                    <dt>{coupon.kind === "review20" ? "Review reward" : "Feedback reward"}</dt>
                    <dd>−{money(coupon.discountMinor)}</dd>
                  </div>
                ))}
                <div>
                  <dt>Delivery</dt>
                  <dd>{shippingMinor === 0 ? "Free" : money(shippingMinor)}</dd>
                </div>
                <div className={`checkout-total${!loading && (quote.couponDiscountMinor ?? 0) > 0 ? " checkout-total-discounted" : ""}`} aria-live="polite" aria-atomic="true">
                  <dt>Total</dt>
                  <dd>{!loading && (quote.couponDiscountMinor ?? 0) > 0 && <del className="checkout-before-coupon">{money(quote.totalMinor + (quote.couponDiscountMinor ?? 0))}</del>}{money(quote.totalMinor)}</dd>
                </div>
              </dl>
              <div className="checkout-coupon">
                <label htmlFor="checkout-code">Coupon code</label>
                <div className="checkout-coupon-entry">
                  <input id="checkout-code" value={couponInput} onChange={event => { setCouponInput(event.target.value.toUpperCase()); setCouponError(""); }} aria-invalid={!!couponError} aria-describedby={couponError ? "checkout-coupon-error" : undefined} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void applyCoupon(); } }} placeholder="Enter coupon code" disabled={loading || processing !== null} autoComplete="off" />
                  <button type="button" disabled={loading || processing !== null || !couponInput.trim() || codes.length >= 2} onClick={() => void applyCoupon()}>Apply</button>
                </div>
                {couponError && <p id="checkout-coupon-error" className="checkout-coupon-error" role="alert"><CircleAlert size={16} aria-hidden />{couponError}</p>}
                {!loading && !error && (quote.couponDiscountMinor ?? 0) > 0 && <p className="checkout-coupon-success" role="status"><CheckCircle2 size={17} aria-hidden />Coupon applied. You saved {money(quote.couponDiscountMinor ?? 0)}.</p>}
                {codes.map(code => <button type="button" className="checkout-code-chip" disabled={loading || processing !== null} aria-label={`Remove coupon ${code}`} key={code} onClick={() => { setCodes(value => value.filter(item => item !== code)); setCouponError(""); requestKey.current = null; }}>{code} ×</button>)}
              </div>
              <div className="checkout-actions">
                {orderError && <p className="checkout-coupon-error" role="alert"><CircleAlert size={16} aria-hidden />{orderError}</p>}
                {processing && (
                  <div className="checkout-submitting-banner" role="status" aria-live="polite">
                    <LoaderCircle size={16} className="checkout-spin" aria-hidden />
                    <span>Submitting your order… Please wait a moment.</span>
                  </div>
                )}
                <button
                  className="checkout-primary"
                  type="submit"
                  disabled={!!processing || loading || !!error || quote.lines.some(line => !line.available) || !quote.currency}
                >
                  {processing === "online" && <LoaderCircle size={18} className="checkout-spin" aria-hidden />}
                  {processing === "online" ? "PLACING YOUR ORDER…" : "ORDER NOW"}
                </button>
                <p className="checkout-or">OR</p>
                <button
                  type="button"
                  className="checkout-secondary"
                  disabled={!!processing || loading || !!error || quote.lines.some(line => !line.available) || !quote.currency}
                  onClick={event => {
                    const form = event.currentTarget.form;
                    if (form) void submit({ preventDefault() {}, currentTarget: form } as React.FormEvent<HTMLFormElement>, "whatsapp");
                  }}
                >
                  {processing === "whatsapp" && <LoaderCircle size={18} className="checkout-spin" aria-hidden />}
                  {processing === "whatsapp" ? "SAVING ORDER FOR WHATSAPP…" : "Order on WhatsApp"}
                </button>
              </div>
              <p className="checkout-help">Your request is saved before you continue to WhatsApp. Opening chat does not confirm the order.</p>
            </aside>
          </div>
        </form>
      )}
    </main>
  );
}



