"use client";

import { Flame, Leaf, Minus, Plus, RotateCcw, ShieldCheck, Snowflake, Truck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addLocalCartQuantity } from "../cart.client";
import QuantityBreakSelector from "../quantity-break/QuantityBreakSelector";
import { quantityQuote } from "../quantity-break/pricing";
import ProductDescription from "./ProductDescription";
import ProductGallery from "./ProductGallery";
import ProductOptions from "./ProductOptions";
import PurchaseActions, { type PurchaseIntent } from "./PurchaseActions";
import type { ProductHeroData } from "./types";
import { discountPercent, formatMoney, resolveVariant } from "./utils";

const highlightIcons = { cold: Snowflake, hot: Flame, leaf: Leaf };
const serviceIcons = { delivery: Truck, returns: RotateCcw, payment: ShieldCheck };

export default function ProductHero({ product }: { product: ProductHeroData }) {
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [intent, setIntent] = useState<PurchaseIntent | null>(null);
  const [error, setError] = useState("");
  const [recommendVisible, setRecommendVisible] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);
  const [adding, setAdding] = useState(false);
  const router = useRouter();
  const sheet = useRef<HTMLDialogElement>(null);
  const variant = resolveVariant(product, choices);
  const priceRange = product.variants.map(item => item.priceMinor);
  const minimum = priceRange.length ? Math.min(...priceRange) : undefined;
  const maximum = priceRange.length ? Math.max(...priceRange) : undefined;
  const discount = variant ? discountPercent(variant.priceMinor, variant.compareAtMinor) : undefined;
  const tierQuote = variant ? quantityQuote(variant.priceMinor, quantity, product.quantityBreaks) : null;
  const selectedMedia = variant?.mediaIds.length ? product.media.filter(item => variant.mediaIds.includes(item.id)) : product.media;
  useEffect(() => {
    window.fbq?.("track", "ViewContent", { content_ids: product.variants.map(item => item.id), content_type: "product", currency: product.currency,
      ...(minimum !== undefined ? { value: minimum / 100 } : {}) });
  }, [product.variants, product.currency, minimum]);
  useEffect(() => {
    const section = document.querySelector(".recommendations");
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => setRecommendVisible(entry.isIntersecting));
    observer.observe(section);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => setFooterVisible(entry.isIntersecting));
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  function choose(optionId: string, valueId: string) {
    const updated = { ...choices, [optionId]: valueId };
    const cleared: string[] = [];
    for (const other of product.options) {
      if (other.id !== optionId && updated[other.id] && !product.variants.some(item => item.choices[optionId] === valueId && item.choices[other.id] === updated[other.id])) {
        delete updated[other.id];
        cleared.push(other.label);
      }
    }
    setChoices(updated);
    const nextVariant = resolveVariant(product, updated);
    setError(cleared.length ? `Choose ${cleared.join(", ")} again for this combination.` : nextVariant?.stock !== null && nextVariant?.stock !== undefined && nextVariant.stock < quantity ? "This quantity is unavailable for the selected options." : "");
    // Preserve the chosen quantity across a variant change; inventory is checked below.
  }
  async function act(action: PurchaseIntent) {
    if (!variant) {
      if (window.matchMedia("(max-width: 767px)").matches) {
        setIntent(action);
        sheet.current?.showModal();
      } else {
        setError("Choose all product options first.");
        document.querySelector<HTMLInputElement>(".options input:not(:checked)")?.focus();
      }
      return;
    }
    if (variant.stock === null || variant.stock < quantity) { setError("This quantity is currently unavailable."); return; }
    if (adding) return;
    setAdding(true); setError("");
    const result = await addLocalCartQuantity(variant.id, quantity, variant.priceMinor);
    setAdding(false);
    if (result.kind === "error") { setError(result.message); return; }
    if (result.kind === "success") {
      if (action === "cart") { setError(""); window.dispatchEvent(new CustomEvent("cart-drawer-open", { detail: { trigger: document.activeElement } })); }
      else router.push("/checkout");
    }
  }
  return <main className="product-hero">
    <div className="product-grid">
      <div className="product-gallery-column"><ProductGallery media={selectedMedia} name={product.name} productId={product.id} /></div>
      <div className="product-details">
        {product.breadcrumbs?.length ? <nav className="breadcrumbs" aria-label="Breadcrumb">{product.breadcrumbs.map((crumb, index) => <span key={index}>{index > 0 && <span className="breadcrumb-divider" aria-hidden>›</span>}{crumb.href ? <a href={crumb.href}>{crumb.label}</a> : <span aria-current={index === product.breadcrumbs!.length - 1 ? "page" : undefined}>{crumb.label}</span>}</span>)}</nav> : null}
        <div className="identity"><h1>{product.name}</h1></div>
        {product.rating && product.rating.count > 0 && <div className="rating" aria-label={`Rated ${product.rating.average} out of 5 from ${product.rating.count} reviews`}><span aria-hidden>★★★★★</span><span>{product.rating.average.toFixed(1)} ({product.rating.count} reviews)</span></div>}
        <div className="price-row">{variant ? <><strong className="price">{formatMoney(variant.priceMinor, product.currency)}</strong>{variant.compareAtMinor && variant.compareAtMinor > variant.priceMinor && <s className="compare-price">{formatMoney(variant.compareAtMinor, product.currency)}</s>}{discount && <span className="discount">Save {discount}%</span>}</> : minimum !== undefined ? <><strong className="price">{minimum === maximum ? formatMoney(minimum, product.currency) : `From ${formatMoney(minimum, product.currency)}`}</strong><span className="price-help">Select options for price and availability</span></> : <span>Price unavailable</span>}</div>
        {variant && <QuantityBreakSelector breaks={product.quantityBreaks} priceMinor={variant.priceMinor} currency={product.currency} quantity={quantity} stock={variant.stock} onQuantityChange={setQuantity} />}
        {!!product.extraDetails?.length && (
          <dl className="extra-details" aria-label="Product specifications">
            {product.extraDetails.map((detail, idx) => (
              <div key={`${detail.label}-${idx}`} className="extra-detail-row">
                <dt>{detail.label}</dt>
                <dd>{detail.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {!!product.highlights?.length && <div className="highlights">{product.highlights.map(item => { const Icon = highlightIcons[item.icon]; return <div key={item.label} className="highlight"><span className="feature-icon"><Icon aria-hidden /></span><span>{item.label}</span></div>; })}</div>}
        <ProductOptions product={product} choices={choices} onChoice={choose} error={error} scope="main" />
        <section className="stock-purchase" aria-label="Purchase details">
          <p className="stock-status">{variant ? variant.stock === null ? "Availability needs confirmation" : variant.stock > 0 ? "In stock" : "Out of stock" : "Choose options to check availability"}</p>
          <div className="quantity-row"><div><h2>Quantity</h2><p>Choose your quantity</p></div><div className="quantity-control"><button aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(value => value - 1)}><Minus aria-hidden /></button><output aria-label="Quantity">{quantity}</output><button aria-label="Increase quantity" disabled={!variant || variant.stock === null || quantity >= variant.stock} onClick={() => setQuantity(value => value + 1)}><Plus aria-hidden /></button></div></div>
          {variant?.stock !== null && variant?.stock !== undefined && variant.stock > 0 && quantity >= variant.stock && <p className="quantity-limit" role="status">Maximum available quantity reached.</p>}
          {variant && <div className="subtotal" aria-live="polite"><span>Product subtotal</span><strong>{formatMoney(tierQuote?.totalMinor ?? variant.priceMinor * quantity, product.currency)}</strong></div>}
        </section>
        <PurchaseActions onAction={action => void act(action)} disabled={adding || !!variant && (variant.stock === null || variant.stock < quantity)} reason={adding ? "Adding to cart…" : "Choose options and quantity. Orders are completed in checkout."} footerVisible={footerVisible} identity={recommendVisible ? { name: product.name, detail: product.options.map(option => option.values.find(value => value.id === choices[option.id])?.label).filter(Boolean).join(" · "), price: variant ? formatMoney(tierQuote?.totalMinor ?? variant.priceMinor * quantity, product.currency) : undefined, image: selectedMedia.find(item => item.mediaType !== "video")?.src } : undefined} />
        {error && <p id="selection-error" className="feedback" role="alert">{error}</p>}
        <ProductDescription key={product.id} description={product.description} />
        {!!product.services?.length && <div className="services">{product.services.map(item => { const Icon = serviceIcons[item.icon]; const content = <><span className="feature-icon"><Icon aria-hidden /></span><span><strong>{item.label}</strong>{item.detail && <small>{item.detail}</small>}</span></>; return item.href ? <a key={item.label} href={item.href} className="service">{content}</a> : <div key={item.label} className="service">{content}</div>; })}</div>}
      </div>
    </div>
    <dialog ref={sheet} className="variant-sheet" aria-label="Choose product options" onClose={() => setIntent(null)}><div className="sheet-inner"><button className="icon-button sheet-close" aria-label="Close option selection" onClick={() => sheet.current?.close()}><X aria-hidden /></button><h2>Choose product options</h2><p>{product.name}</p><ProductOptions product={product} choices={choices} onChoice={choose} error={error} scope="sheet" /><p className="sheet-stock">{variant ? variant.stock === 0 ? "Out of stock" : `${formatMoney(variant.priceMinor, product.currency)} · ${variant.stock === null ? "Availability needs confirmation" : "In stock"}` : "Select all options"}</p><button className="sheet-action" disabled={!variant || variant.stock === 0} onClick={() => { sheet.current?.close(); if (intent) void act(intent); }}>Continue {intent === "cart" ? "to cart" : "to checkout"}</button></div></dialog>
  </main>;
}
