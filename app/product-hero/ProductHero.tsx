"use client";

import { Flame, Leaf, Minus, Plus, RotateCcw, ShieldCheck, Snowflake, Truck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addLocalCartQuantity } from "../cart.client";
import { trackClarityEvent } from "../clarity.client";
import QuantityBreakSelector from "../quantity-break/QuantityBreakSelector";
import { quantityQuote, validBreaks } from "../quantity-break/pricing";
import ProductDescription from "./ProductDescription";
import ProductGallery from "./ProductGallery";
import ProductOptions from "./ProductOptions";
import PurchaseActions, { type PurchaseIntent } from "./PurchaseActions";
import type { ProductExtraDetail, ProductHeroData, ProductMedia, ProductVariant } from "./types";
import { discountPercent, formatMoney, resolveVariant } from "./utils";
import { OrderProgress, PriceFeedbackLink, RefundGuarantee, type SocialStats } from "../products/[slug]/ProductSocial";

const highlightIcons = { cold: Snowflake, hot: Flame, leaf: Leaf };
const serviceIcons = { delivery: Truck, returns: RotateCcw, payment: ShieldCheck };

function pluralizeUnit(unit: string | undefined, count: number): string {
  const clean = (unit || "unit").trim();
  if (count === 1) return clean;
  return clean.endsWith("s") ? clean : `${clean}s`;
}

function resolveInitialVariant(product: ProductHeroData, initialVariantParam?: string): ProductVariant | undefined {
  if (!product.variants.length) return undefined;
  const trimmed = initialVariantParam?.trim();
  if (trimmed) {
    const needle = trimmed.toLowerCase();
    const directMatch = product.variants.find(
      variant =>
        variant.id.toLowerCase() === needle ||
        variant.sku.toLowerCase() === needle ||
        variant.title?.trim().toLowerCase() === needle,
    );
    if (directMatch) return directMatch;

    const optionMatch = product.variants.find(variant =>
      product.options.some(option => {
        const valueId = variant.choices[option.id];
        const value = option.values.find(item => item.id === valueId);
        if (!value) return false;
        return (
          value.valueKey?.toLowerCase() === needle ||
          value.id.toLowerCase() === needle ||
          value.label.trim().toLowerCase().replace(/\s+/g, "-") === needle
        );
      }),
    );
    if (optionMatch) return optionMatch;
  }

  return (
    product.variants.find(variant => variant.isDefault) ??
    product.variants.find(variant => variant.stock === null || variant.stock > 0) ??
    product.variants[0]
  );
}

function getInitialQuantity(product: ProductHeroData, initialVariant: ProductVariant | undefined): number {
  const tiers = validBreaks(product.quantityBreaks);
  const hasTierTwo = tiers.some(tier => tier.minimum === 2);
  if (hasTierTwo && initialVariant && initialVariant.stock !== null && initialVariant.stock >= 2) {
    return 2;
  }
  return 1;
}

export default function ProductHero({
  product,
  initialVariantParam,
  slug,
  stats,
}: {
  product: ProductHeroData;
  initialVariantParam?: string;
  slug: string;
  stats: SocialStats;
}) {
  const initialVariant = resolveInitialVariant(product, initialVariantParam);
  const initialQuantity = getInitialQuantity(product, initialVariant);

  const [choices, setChoices] = useState<Record<string, string>>(() =>
    product.options.length > 0 && initialVariant ? { ...initialVariant.choices } : {},
  );
  const [quantity, setQuantity] = useState<number>(() => initialQuantity);
  const [intent, setIntent] = useState<PurchaseIntent | null>(null);
  const [error, setError] = useState("");
  const [footerVisible, setFooterVisible] = useState(false);
  const [adding, setAdding] = useState(false);
  const router = useRouter();
  const sheet = useRef<HTMLDialogElement>(null);
  const viewTracked = useRef(false);

  const variant = resolveVariant(product, choices);
  const priceRange = product.variants.map(item => item.priceMinor);
  const minimum = priceRange.length ? Math.min(...priceRange) : undefined;
  const maximum = priceRange.length ? Math.max(...priceRange) : undefined;
  const discount = variant ? discountPercent(variant.priceMinor, variant.compareAtMinor) : undefined;
  const tierQuote = variant ? quantityQuote(variant.priceMinor, quantity, product.quantityBreaks, product.currency) : null;

  const selectedMedia = variant?.mediaIds.length
    ? (() => {
        const byId = new Map(product.media.map(item => [item.id, item]));
        const ordered = variant.mediaIds.map(id => byId.get(id)).filter((item): item is ProductMedia => Boolean(item));
        return ordered.length ? ordered : product.media;
      })()
    : product.media;

  const initialOfferMinor = initialVariant
    ? (quantityQuote(initialVariant.priceMinor, initialQuantity, product.quantityBreaks, product.currency)?.totalMinor ??
      initialVariant.priceMinor * initialQuantity)
    : minimum;

  useEffect(() => {
    if (viewTracked.current) return;
    viewTracked.current = true;
    const contentIds = initialVariant ? [initialVariant.id] : product.variants.map(item => item.id);
    window.fbq?.("track", "ViewContent", {
      content_ids: contentIds,
      content_type: "product",
      currency: product.currency,
      ...(initialOfferMinor !== undefined ? { value: Number((initialOfferMinor / 100).toFixed(2)) } : {}),
    });
    trackClarityEvent("ProductViewed");
  }, [initialVariant, product.variants, product.currency, initialOfferMinor]);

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
      if (
        other.id !== optionId &&
        updated[other.id] &&
        !product.variants.some(item => item.choices[optionId] === valueId && item.choices[other.id] === updated[other.id])
      ) {
        delete updated[other.id];
        cleared.push(other.label);
      }
    }
    setChoices(updated);
    const nextVariant = resolveVariant(product, updated);
    setError(
      cleared.length
        ? `Choose ${cleared.join(", ")} again for this combination.`
        : nextVariant?.stock !== null && nextVariant?.stock !== undefined && nextVariant.stock < quantity
          ? "This quantity is unavailable for the selected options."
          : "",
    );
    // Preserve the chosen quantity across a variant change; inventory is checked above.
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
    if (variant.stock === null || variant.stock < quantity) {
      setError("This quantity is currently unavailable.");
      return;
    }
    if (adding) return;
    const offerValueMinor = tierQuote?.totalMinor ?? variant.priceMinor * quantity;
    setAdding(true);
    setError("");
    const result = await addLocalCartQuantity(variant.id, quantity, variant.priceMinor, {
      currency: product.currency,
      valueMinor: offerValueMinor,
    });
    setAdding(false);
    if (result.kind === "error") {
      setError(result.message);
      return;
    }
    if (result.kind === "success") {
      if (action === "cart") {
        setError("");
        window.dispatchEvent(new CustomEvent("cart-drawer-open", { detail: { trigger: document.activeElement } }));
      } else {
        router.push("/checkout");
      }
    }
  }

  const hasFreeDelivery = Boolean(variant?.freeDelivery ?? product.freeDelivery);
  const perUnitMinor =
    variant?.packSize && variant.packSize > 0 ? Math.round(variant.priceMinor / variant.packSize) : undefined;
  const variantSubtitleLine = variant ? [variant.title, variant.subtitle].filter(Boolean).join(" · ") : undefined;
  const totalPayableMinor = variant ? (tierQuote?.totalMinor ?? variant.priceMinor * quantity) : undefined;

  const combinedDetails: ProductExtraDetail[] = [];
  const seenLabels = new Set<string>();
  for (const detail of [...(variant?.specifications ?? []), ...(product.extraDetails ?? [])]) {
    const key = detail.label.trim().toLowerCase();
    if (!key || seenLabels.has(key)) continue;
    seenLabels.add(key);
    combinedDetails.push(detail);
  }

  const totalUnits = variant?.packSize ? variant.packSize * quantity : undefined;
  const totalUnitsText =
    totalUnits !== undefined ? ` (${totalUnits} ${pluralizeUnit(variant?.packUnit, totalUnits)})` : "";
  const optionLabels = product.options
    .map(option => option.values.find(value => value.id === choices[option.id])?.label)
    .filter(Boolean)
    .join(" · ");
  const stickyDetailParts = variant
    ? [
        variant.title || optionLabels || undefined,
        variant.packSize
          ? `${quantity} ${quantity === 1 ? "pack" : "packs"}${totalUnitsText}`
          : `Qty ${quantity}`,
        hasFreeDelivery ? "Free delivery" : undefined,
      ].filter(Boolean)
    : [];

  const stickyIdentity = variant
    ? {
        name: product.name,
        detail: stickyDetailParts.join(" · "),
        price: totalPayableMinor !== undefined ? formatMoney(totalPayableMinor, product.currency) : undefined,
        image: selectedMedia.find(item => item.mediaType !== "video")?.src,
      }
    : undefined;

  const actionReason = adding
    ? "Adding to cart…"
    : variant && variant.stock === 0
      ? "This pack is currently out of stock."
      : hasFreeDelivery
        ? `${product.shippingSummary || "Free delivery"} · Orders are completed in checkout.`
        : "Choose options and quantity. Orders are completed in checkout.";

  return (
    <main className="product-hero">
      <div className="product-grid">
        <div className="product-gallery-column">
          <ProductGallery media={selectedMedia} name={product.name} productId={product.id} activeVariantId={variant?.id} />
          <OrderProgress stats={stats} />
        </div>
        <div className="product-details">
          {product.breadcrumbs?.length ? (
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              {product.breadcrumbs.map((crumb, index) => (
                <span key={index}>
                  {index > 0 && (
                    <span className="breadcrumb-divider" aria-hidden>
                      ›
                    </span>
                  )}
                  {crumb.href ? (
                    <a href={crumb.href}>{crumb.label}</a>
                  ) : (
                    <span aria-current={index === product.breadcrumbs!.length - 1 ? "page" : undefined}>{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
          ) : null}

          <div className="identity">
            <h1>{product.name}</h1>
            {variantSubtitleLine && <p className="variant-identity">{variantSubtitleLine}</p>}
            {variant?.sku && <p className="sku">SKU: {variant.sku}</p>}
          </div>

          {product.rating && product.rating.count > 0 && (
            <div className="rating" aria-label={`Rated ${product.rating.average} out of 5 from ${product.rating.count} reviews`}>
              <span aria-hidden>★★★★★</span>
              <span>
                {product.rating.average.toFixed(1)} ({product.rating.count} reviews)
              </span>
            </div>
          )}

          <div className="price-row">
            {variant ? (
              <>
                <strong className="price">{formatMoney(variant.priceMinor, product.currency)}</strong>
                {variant.compareAtMinor && variant.compareAtMinor > variant.priceMinor && (
                  <s className="compare-price">{formatMoney(variant.compareAtMinor, product.currency)}</s>
                )}
                {discount && <span className="discount">Save {discount}%</span>}
                {perUnitMinor !== undefined && (
                  <span className="unit-price">
                    {formatMoney(perUnitMinor, product.currency)} per {variant.packUnit || "unit"}
                  </span>
                )}
                {hasFreeDelivery && (
                  <span className="delivery-badge" title={product.shippingSummary}>
                    <Truck aria-hidden="true" />
                    <span>Free delivery</span>
                  </span>
                )}
              </>
            ) : minimum !== undefined ? (
              <>
                <strong className="price">
                  {minimum === maximum ? formatMoney(minimum, product.currency) : `From ${formatMoney(minimum, product.currency)}`}
                </strong>
                <span className="price-help">Select options for price and availability</span>
              </>
            ) : (
              <span>Price unavailable</span>
            )}
          </div>

          <ProductOptions product={product} choices={choices} onChoice={choose} error={error} scope="main" loading={adding} />

          {variant && (
            <QuantityBreakSelector
              breaks={product.quantityBreaks}
              priceMinor={variant.priceMinor}
              currency={product.currency}
              quantity={quantity}
              stock={variant.stock}
              packSize={variant.packSize}
              packUnit={variant.packUnit}
              freeDelivery={hasFreeDelivery}
              onQuantityChange={setQuantity}
            />
          )}

          <section className="stock-purchase" aria-label="Purchase details">
            <p className="stock-status" data-out-of-stock={variant && variant.stock === 0 ? "true" : undefined}>
              {variant
                ? variant.stock === null
                  ? "Availability needs confirmation"
                  : variant.stock > 0
                    ? "In stock"
                    : "Out of stock"
                : "Choose options to check availability"}
            </p>
            <div className="quantity-row">
              <div>
                <h2>Quantity</h2>
                <p>Choose your quantity</p>
              </div>
              <div className="quantity-control">
                <button aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(value => value - 1)}>
                  <Minus aria-hidden />
                </button>
                <output aria-label="Quantity">{quantity}</output>
                <button
                  aria-label="Increase quantity"
                  disabled={!variant || variant.stock === null || quantity >= variant.stock}
                  onClick={() => setQuantity(value => value + 1)}
                >
                  <Plus aria-hidden />
                </button>
              </div>
            </div>
            {variant?.stock !== null && variant?.stock !== undefined && variant.stock > 0 && quantity >= variant.stock && (
              <p className="quantity-limit" role="status">
                Maximum available quantity reached.
              </p>
            )}
            {variant && totalPayableMinor !== undefined && (
              <div className="subtotal" aria-live="polite">
                <span className="subtotal-label">
                  <span>Total payable</span>
                  {(tierQuote?.savingsMinor || hasFreeDelivery) && (
                    <span className="subtotal-meta">
                      {[
                        tierQuote && tierQuote.savingsMinor > 0
                          ? `Saving ${formatMoney(tierQuote.savingsMinor, product.currency)}`
                          : undefined,
                        hasFreeDelivery ? "Free delivery" : undefined,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                </span>
                <span className="subtotal-prices">
                  {tierQuote && tierQuote.savingsMinor > 0 && <s>{formatMoney(tierQuote.regularMinor, product.currency)}</s>}
                  <strong>{formatMoney(totalPayableMinor, product.currency)}</strong>
                </span>
              </div>
            )}
          </section>

          <RefundGuarantee placement="mobile" />
          <PriceFeedbackLink slug={slug} placement="mobile" />

          <PurchaseActions
            onAction={action => void act(action)}
            disabled={adding || (!!variant && (variant.stock === null || variant.stock < quantity))}
            reason={actionReason}
            footerVisible={footerVisible}
            identity={stickyIdentity}
          />
          <RefundGuarantee placement="desktop" />
          <PriceFeedbackLink slug={slug} placement="desktop" />

          {error && (
            <p id="selection-error" className="feedback" role="alert">
              {error}
            </p>
          )}

          {!!combinedDetails.length && (
            <dl className="extra-details" aria-label="Product specifications">
              {combinedDetails.map((detail, idx) => (
                <div key={`${detail.label}-${idx}`} className="extra-detail-row">
                  <dt>{detail.label}</dt>
                  <dd>{detail.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {!!product.highlights?.length && (
            <div className="highlights">
              {product.highlights.map(item => {
                const Icon = highlightIcons[item.icon];
                return (
                  <div key={item.label} className="highlight">
                    <span className="feature-icon">
                      <Icon aria-hidden />
                    </span>
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          <ProductDescription key={product.id} description={product.description} />

          {!!product.services?.length && (
            <div className="services">
              {product.services.map(item => {
                const Icon = serviceIcons[item.icon];
                const content = (
                  <>
                    <span className="feature-icon">
                      <Icon aria-hidden />
                    </span>
                    <span>
                      <strong>{item.label}</strong>
                      {item.detail && <small>{item.detail}</small>}
                    </span>
                  </>
                );
                return item.href ? (
                  <a key={item.label} href={item.href} className="service">
                    {content}
                  </a>
                ) : (
                  <div key={item.label} className="service">
                    {content}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <dialog ref={sheet} className="variant-sheet" aria-label="Choose product options" onClose={() => setIntent(null)}>
        <div className="sheet-inner">
          <button className="icon-button sheet-close" aria-label="Close option selection" onClick={() => sheet.current?.close()}>
            <X aria-hidden />
          </button>
          <h2>Choose product options</h2>
          <p>{product.name}</p>
          <ProductOptions product={product} choices={choices} onChoice={choose} error={error} scope="sheet" loading={adding} />
          <p className="sheet-stock">
            {variant
              ? variant.stock === 0
                ? "Out of stock"
                : `${formatMoney(variant.priceMinor, product.currency)} · ${
                    variant.stock === null ? "Availability needs confirmation" : "In stock"
                  }`
              : "Select all options"}
          </p>
          <button
            className="sheet-action"
            disabled={!variant || variant.stock === 0}
            onClick={() => {
              sheet.current?.close();
              if (intent) void act(intent);
            }}
          >
            Continue {intent === "cart" ? "to cart" : "to checkout"}
          </button>
        </div>
      </dialog>
    </main>
  );
}
