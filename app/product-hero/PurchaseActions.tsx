"use client";
import { ArrowRight, MessageCircle, ShoppingBag } from "lucide-react";
import Image from "next/image";

export type PurchaseIntent = "cart" | "buy" | "whatsapp";
export default function PurchaseActions({ onAction, disabled, reason, identity, footerVisible = false }: { onAction: (intent: PurchaseIntent) => void; disabled: boolean; reason: string; identity?: { name: string; detail?: string; price?: string; image?: string }; footerVisible?: boolean }) {
  return <div className="purchase-wrap" data-footer-visible={footerVisible}>{identity && <div className="purchase-identity">{identity.image ? <span className="purchase-identity-media"><Image src={identity.image} alt="" fill sizes="44px" /></span> : <span className="purchase-identity-media" aria-hidden />}<span className="purchase-identity-copy"><strong>{identity.name}</strong>{identity.detail && <small>{identity.detail}</small>}</span>{identity.price && <strong className="purchase-identity-price">{identity.price}</strong>}</div>}<div className="purchase-actions">
    <button className="purchase-button purchase-cart" disabled={disabled} title={disabled ? reason : undefined} onClick={() => onAction("cart")}><ShoppingBag aria-hidden /><span>Add to Cart</span></button>
    <button className="purchase-button purchase-buy" disabled={disabled} title={disabled ? reason : undefined} onClick={() => onAction("buy")}><span>Buy Now</span><ArrowRight aria-hidden /></button>
    <button className="purchase-button purchase-whatsapp" disabled={disabled} title={disabled ? reason : undefined} onClick={() => onAction("whatsapp")}><MessageCircle aria-hidden /><span>WhatsApp<span className="whatsapp-order"> Order</span></span></button>
  </div><p className="integration-note">{reason}</p></div>;
}
