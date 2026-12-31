"use client";

import { AlertCircle, Check, ChevronDown, LoaderCircle, Plus, RotateCw, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CardData } from "./catalog.server";
import { addLocalCartUnit, isAdding, openCartDrawer, useAdding, useCartQuantity } from "./cart.client";
import type { ProductHeroData } from "./product-hero/types";
import { formatMoney } from "./product-hero/utils";

export type QuickAddState = "idle" | "loading" | "success" | "in-cart" | "error" | "sold-out" | "requires-options" | "reconciling" | "quantity-limit";

export function QuickAddButton({ state, quantity = 0, message, onClick }: { state: QuickAddState; quantity?: number; message?: string; onClick?: () => void }) {
  const content = {
    idle: [ShoppingBag, "Add to cart"], loading: [LoaderCircle, "Adding…"], success: [Check, "Added to cart"],
    "in-cart": [Plus, "ADD ANOTHER"], error: [RotateCw, "TRY AGAIN"], "sold-out": [null, "SOLD OUT"],
    "requires-options": [ChevronDown, "Choose options"], reconciling: [LoaderCircle, "Checking cart…"],
    "quantity-limit": [AlertCircle, "LIMIT REACHED"],
  } as const;
  const [Icon, label] = content[state];
  const disabled = state === "sold-out" || state === "quantity-limit";
  const pending = state === "loading" || state === "success" || state === "reconciling";
  const helper = state === "in-cart" ? `${quantity} item${quantity === 1 ? "" : "s"} in your cart` : state === "error" ? message || "Couldn't add item. Please try again." : state === "quantity-limit" ? "Maximum available quantity reached." : "";
  return <div className="quick-add-wrap" aria-busy={state === "loading" || state === "reconciling"}>
    <button type="button" className="recommend-action quick-add" data-state={state} disabled={disabled} aria-disabled={pending || undefined} onClick={pending ? undefined : onClick} aria-label={state === "in-cart" ? `Add another; ${helper}` : label}>
      {Icon && <Icon aria-hidden="true" strokeWidth={2} className="quick-add-icon" />}<span>{label}</span>
    </button>
    <p className="quick-add-helper" role={state === "error" ? "alert" : "status"}>{helper}</p>
    <span className="sr-only" role="status" aria-live="polite">{state === "success" ? "Added to cart." : ""}</span>
  </div>;
}

function defaultChoicesFor(product: ProductHeroData | null): Record<string, string> {
  if (!product?.variants.length) return {};
  const preferred =
    product.variants.find(variant => variant.isDefault && (variant.stock === null || variant.stock > 0)) ??
    product.variants.find(variant => variant.isDefault) ??
    product.variants.find(variant => variant.stock === null || variant.stock > 0) ??
    product.variants[0];
  return preferred ? { ...preferred.choices } : {};
}

export default function QuickAdd({ item, initialProduct }: { item: CardData; initialProduct?: ProductHeroData }) {
  const quantity = useCartQuantity(item.variantId);
  const [transient, setTransient] = useState<"loading" | "success" | "error" | "reconciling" | "sold-out" | "quantity-limit" | null>(null);
  const [limitAtQuantity, setLimitAtQuantity] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState<{ variantId: string; quantity: number } | null>(null);
  const [message, setMessage] = useState("");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [product, setProduct] = useState<ProductHeroData | null>(initialProduct ?? null);
  const [chosen, setChosen] = useState<Record<string, string>>(() => defaultChoicesFor(initialProduct ?? null));
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<number | null>(null);
  const guard = useRef(false);
  const activeVariant = item.action === "quick" ? item.variantId : product?.variants.find(variant => product.options.every(option => chosen[option.id] === variant.choices[option.id]))?.id;
  const selected = product?.variants.find(variant => variant.id === activeVariant);
  const selectedQuantity = useCartQuantity(activeVariant);
  const sharedPending = useAdding(activeVariant);
  const stock = item.action === "quick" ? item.stock : selected?.stock;
  const state: QuickAddState = sharedPending || transient === "loading" ? "loading" : transient === "reconciling" ? "reconciling" :
    transient === "success" && confirmed?.variantId === activeVariant && confirmed?.quantity === (item.action === "options" ? selectedQuantity : quantity) ? "success" :
    item.action === "options" ? "requires-options" : stock === 0 ? "sold-out" :
    transient === "sold-out" ? "sold-out" : stock != null && quantity >= stock || transient === "quantity-limit" && limitAtQuantity !== null && quantity >= limitAtQuantity ? "quantity-limit" :
    transient === "error" ? "error" : quantity > 0 ? "in-cart" : "idle";

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  async function add(variantId: string, priceMinor: number) {
    if (guard.current || isAdding(variantId)) return false;
    guard.current = true;
    setTransient("loading"); setMessage("");
    const result = await addLocalCartUnit(variantId, priceMinor, {
      currency: product?.currency ?? item.currency,
      valueMinor: priceMinor,
    });
    guard.current = false;
    if (result.kind === "success") {
      setConfirmed({ variantId, quantity: result.quantity });
      setTransient("success");
      closeOptions();
      requestAnimationFrame(() => openCartDrawer(document.activeElement instanceof HTMLElement ? document.activeElement : null));
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setTransient(null), 2000);
      return true;
    } else if (result.kind === "error") {
      setMessage(result.message);
      if (item.action === "quick" && result.code === "sold-out") setTransient("sold-out");
      else if (item.action === "quick" && result.code === "quantity-limit") { setLimitAtQuantity(quantity); setTransient("quantity-limit"); }
      else setTransient("error");
    } else setTransient(null);
    return false;
  }
  async function openOptions() {
    setOptionsOpen(true);
    if (!product) {
      try {
        const response = await fetch(`/api/products/${encodeURIComponent(item.slug)}`);
        if (!response.ok) throw new Error();
        const loaded = await response.json() as ProductHeroData;
        setProduct(loaded);
        setChosen(current => (Object.keys(current).length ? current : defaultChoicesFor(loaded)));
      } catch { setMessage("Options are unavailable. Please try again."); }
    } else {
      setChosen(current => (Object.keys(current).length ? current : defaultChoicesFor(product)));
    }
  }
  useEffect(() => {
    const node = dialog.current;
    if (optionsOpen && node && !node.open) { node.showModal(); document.body.classList.add("quick-add-modal-open"); }
    if (!optionsOpen && node?.open) node.close();
    return () => document.body.classList.remove("quick-add-modal-open");
  }, [optionsOpen]);
  function closeOptions() { dialog.current?.close(); setOptionsOpen(false); }
  return <>
    <QuickAddButton state={state} quantity={quantity} message={message} onClick={() => item.action === "options" ? openOptions() : item.variantId && add(item.variantId, item.priceMinor)} />
    {item.action === "options" && <dialog ref={dialog} className="quick-add-dialog" aria-label={`Select options for ${item.name}`} onClose={() => setOptionsOpen(false)}>
      <div className="quick-add-dialog-inner"><button className="icon-button quick-add-close" type="button" aria-label="Close options" onClick={closeOptions}><X aria-hidden /></button>
        <h2>Select options</h2><p>{item.name}</p>
        {product ? product.options.map(option => <fieldset key={option.id} className="quick-add-option"><legend>{option.label}</legend><div>{option.values.map(value => {
          const available = product.variants.some(variant => variant.stock !== null && variant.stock > 0 && variant.choices[option.id] === value.id && product.options.every(other => other.id === option.id || !chosen[other.id] || variant.choices[other.id] === chosen[other.id]));
          return <label key={value.id}><input type="radio" name={`quick-${item.id}-${option.id}`} checked={chosen[option.id] === value.id} disabled={!available} onChange={() => setChosen(current => ({ ...current, [option.id]: value.id }))} />{value.label}</label>;
        })}</div></fieldset>) : <p role="status">{message || "Loading options…"}</p>}
        {selected && (
          <div className="quick-add-meta">
            <p>
              {selected.subtitle ? `${selected.subtitle} · ` : ""}
              {formatMoney(selected.priceMinor, product!.currency)}
              {selected.packSize && selected.packSize > 0
                ? ` (${formatMoney(Math.round(selected.priceMinor / selected.packSize), product!.currency)} / ${selected.packUnit || "unit"})`
                : ""}
              {" · "}
              {selected.stock === 0 ? "Out of stock" : `${selected.stock ?? "Unknown"} available`}
              {selectedQuantity > 0 ? ` · ${selectedQuantity} in cart` : ""}
            </p>
            {(selected.freeDelivery ?? product?.freeDelivery) && (
              <span className="quick-add-delivery">Free delivery</span>
            )}
          </div>
        )}
        <button type="button" className="sheet-action" disabled={!selected || selected.stock === null || selected.stock <= selectedQuantity || transient === "loading"} onClick={async () => { if (!selected) return; if (await add(selected.id, selected.priceMinor)) closeOptions(); }}>Add to cart</button>
        {transient === "error" && <p role="alert">{message}</p>}
      </div>
    </dialog>}
  </>;
}
