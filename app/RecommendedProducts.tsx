"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Heart, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CardData } from "./catalog.server";
import { discountPercent, formatMoney } from "./product-hero/utils";
import QuickAdd from "./QuickAdd";
import { useProductOpening } from "./ProductOpeningLink";

export function ProductCard({ item }: { item: CardData }) {
  const saved = useSyncExternalStore(
    callback => { window.addEventListener("storage", callback); window.addEventListener("wishlist-change", callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener("wishlist-change", callback); }; },
    () => localStorage.getItem(`wishlist:${item.id}`) === "1",
    () => false,
  );
  const [feedback, setFeedback] = useState("");
  const { opening: navigating, openingEvents } = useProductOpening();
  const discount = discountPercent(item.priceMinor, item.compareAtMinor);
  return <article className="recommend-card" aria-busy={navigating}>
    <div className="recommend-media">
      {item.media ? <Link href={`/products/${item.slug}`} aria-label={`View ${item.name}`} {...openingEvents}><Image src={item.media.src} alt={item.media.alt} fill sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw" className="recommend-image" /></Link> : <div className="recommend-placeholder" role="img" aria-label="Product image unavailable">Product image unavailable</div>}
      {discount && <span className="recommend-badge">Save {discount}%</span>}
      <button className="icon-button recommend-heart" aria-label={saved ? `Remove ${item.name} from guest wishlist` : `Save ${item.name} to guest wishlist`} aria-pressed={saved} onClick={() => { try { if (saved) localStorage.removeItem(`wishlist:${item.id}`); else localStorage.setItem(`wishlist:${item.id}`, "1"); window.dispatchEvent(new Event("wishlist-change")); setFeedback(saved ? "Removed from guest wishlist." : "Saved to guest wishlist."); } catch { setFeedback("Wishlist could not be saved on this device."); } }}><Heart aria-hidden fill={saved ? "currentColor" : "none"} /></button>
    </div>
    <div className="recommend-info">{item.category && <span className="recommend-category">{item.category}</span>}<Link href={`/products/${item.slug}`} className="recommend-title" {...openingEvents}>{item.name}</Link>{item.attribute && <p className="recommend-attribute">{item.attribute}</p>}{item.freeDelivery && <span className="recommend-delivery">Free delivery</span>}
      <div className="recommend-price"><strong>{formatMoney(item.priceMinor,item.currency)}</strong>{item.compareAtMinor && item.compareAtMinor > item.priceMinor && <s>{formatMoney(item.compareAtMinor,item.currency)}</s>}</div>
      <QuickAdd item={item} />
      {feedback && <p className="recommend-feedback" role="status">{feedback}</p>}
    </div>
    {navigating && <div className="recommend-card-loading" role="status"><LoaderCircle aria-hidden="true" />Opening product…</div>}
  </article>;
}
export default function RecommendedProducts({ products }: { products: CardData[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const max = element.scrollWidth - element.clientWidth;
      setOverflow(max > 1);
      setProgress(max > 0 ? element.scrollLeft / max : 0);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [products]);
  if (!products.length) return null;
  function measure() { const el = rail.current; if (!el) return; const max = el.scrollWidth - el.clientWidth; setOverflow(max > 1); setProgress(max > 0 ? el.scrollLeft / max : 0); }
  function move(direction: number) { const el = rail.current; if (!el) return; const card = el.querySelector<HTMLElement>(".recommend-card"); el.scrollBy({ left: direction * (card?.getBoundingClientRect().width || el.clientWidth), behavior: "smooth" }); }
  return <section className="recommendations" aria-labelledby="recommend-heading">
    <div className="recommend-heading-row"><div><h2 id="recommend-heading">You may also like.</h2><p>More everyday essentials, thoughtfully selected.</p></div><div className="recommend-arrows" aria-label="Recommendation navigation"><button className="icon-button" aria-label="Previous products" disabled={!overflow || progress <= 0} onClick={() => move(-1)}><ChevronLeft aria-hidden /></button><button className="icon-button" aria-label="Next products" disabled={!overflow || progress >= 1} onClick={() => move(1)}><ChevronRight aria-hidden /></button></div></div>
    <div ref={rail} className="recommend-rail" onScroll={measure}>{products.map(item => <ProductCard key={item.id} item={item} />)}</div>
    <div className="recommend-footer">{overflow && <div className="recommend-progress" aria-label="Carousel progress"><span style={{ "--semantic-carousel-progress": `${progress * 100}%` } as React.CSSProperties} /></div>}<Link href="/products" className="recommend-explore">Explore all products <ArrowRight aria-hidden /></Link></div>
  </section>;
}
