"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, ChevronRight, CookingPot, Heart, HeartPulse, House, Laptop, Menu, MessageCircle, Plane, Search, ShoppingBag, Sparkles, Tag, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { NavigationData } from "../catalog.server";
import { formatMoney } from "../product-hero/utils";

type Overlay = "menu" | "search" | "wishlist" | null;
type SearchItem = { id: string; slug: string; name: string; attribute?: string; currency: string; priceMinor: number; media?: { src: string; alt: string; width: number; height: number } };
const categoryIcons: Record<string, typeof ShoppingBag> = { "home-and-living": House, "kitchen-essentials": CookingPot, "tech-and-gadgets": Laptop, "travel-and-everyday": Plane, "personal-care": HeartPulse };
function CategoryTile({ slug }: { slug: string }) { const Icon = categoryIcons[slug] ?? ShoppingBag; return <span className="header-tile"><Icon aria-hidden /></span>; }

function useCartSnapshot() {
  return useSyncExternalStore(callback => {
    window.addEventListener("storage", callback);
    window.addEventListener("cart-change", callback);
    return () => { window.removeEventListener("storage", callback); window.removeEventListener("cart-change", callback); };
  }, () => localStorage.getItem("local-cart-v1") || "{}", () => "{}");
}
function useWishlistIds() {
  return useSyncExternalStore(callback => {
    window.addEventListener("storage", callback);
    window.addEventListener("wishlist-change", callback);
    return () => { window.removeEventListener("storage", callback); window.removeEventListener("wishlist-change", callback); };
  }, () => Object.keys(localStorage).filter(key => key.startsWith("wishlist:") && localStorage.getItem(key) === "1").map(key => key.slice(9)).sort().join(","), () => "");
}
function useDismissedAnnouncement(id?: string) {
  return useSyncExternalStore(callback => {
    window.addEventListener("announcement-change", callback);
    return () => window.removeEventListener("announcement-change", callback);
  }, () => id ? sessionStorage.getItem(`announcement:${id}`) === "dismissed" : false, () => false);
}
function FeatureCard({ feature, onNavigate }: { feature: NavigationData["features"][number]; onNavigate: () => void }) {
  return <Link className="header-feature" href={feature.href} onClick={onNavigate}>
    <span className="header-feature-copy"><strong>{feature.title}</strong><small>Explore category <ArrowRight aria-hidden /></small></span>
    <span className="header-feature-image"><Image src={feature.media.src} alt={feature.media.alt} fill sizes="(max-width: 767px) 45vw, 18vw" /></span>
  </Link>;
}
function SearchContent({ close }: { close: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchItem[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [retry, setRetry] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    if (!query.trim()) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setStatus("loading");
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Search unavailable");
        const data = await response.json() as { results: SearchItem[] };
        setResults(data.results); setStatus("success");
      } catch { if (!controller.signal.aborted) setStatus("error"); }
    }, Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--semantic-header-search-debounce")));
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, retry]);
  const submit = () => { close(); router.push(`/products?q=${encodeURIComponent(query.trim())}`); };
  return <div className="header-search-content"><div className="header-dialog-title"><h2 id="header-dialog-heading">Search products</h2><button className="header-icon header-close" aria-label="Close search" onClick={close}><X aria-hidden /></button></div>
    <form className="header-search-form" onSubmit={event => { event.preventDefault(); submit(); }}><Search aria-hidden /><input ref={input} value={query} maxLength={80} onChange={event => { setQuery(event.target.value); if (!event.target.value.trim()) { setStatus("idle"); setResults([]); } }} placeholder="Search products" aria-label="Search products" />{query && <button type="button" className="header-icon" aria-label="Clear search" onClick={() => { setQuery(""); setResults([]); setStatus("idle"); input.current?.focus(); }}><X aria-hidden /></button>}</form>
    <div className="header-search-results" role="status" aria-live="polite">{status === "loading" && <p>Searching…</p>}{status === "error" && <p>Search is unavailable. <button className="header-retry" onClick={() => setRetry(value => value + 1)}>Retry</button></p>}{status === "success" && !results.length && <p>No matching products.</p>}{status === "success" && results.map(item => <Link key={item.id} href={`/products/${item.slug}`} className="header-search-result" onClick={close}>{item.media && <span><Image src={item.media.src} alt="" fill sizes="64px" /></span>}<strong>{item.name}</strong><small>{formatMoney(item.priceMinor, item.currency)}</small></Link>)}</div>
    {query.trim() && <button className="header-view-all" onClick={submit}>View all results <ArrowRight aria-hidden /></button>}
  </div>;
}

export default function HeaderClient({ data }: { data: NavigationData }) {
  const [shopOpen, setShopOpen] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const hoverTimer = useRef<number | null>(null);
  const lockedScroll = useRef(0);
  const lastScrollY = useRef(0);
  const cartSnapshot = useCartSnapshot();
  let cart: Record<string, number> = {};
  try { cart = JSON.parse(cartSnapshot) as Record<string, number>; } catch { cart = {}; }
  const cartCount = Object.entries(cart).reduce((sum, [id, value]) => sum + (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) && Number.isInteger(value) && value > 0 && value <= 99 ? value : 0), 0);
  const wishlistIds = useWishlistIds();
  useEffect(() => {
    const openFromFooter = (event: Event) => {
      const source = (event as CustomEvent<HTMLElement>).detail;
      if (!(source instanceof HTMLElement)) return;
      opener.current = source;
      setShopOpen(false);
      setOverlay("wishlist");
    };
    window.addEventListener("footer-open-wishlist", openFromFooter);
    return () => window.removeEventListener("footer-open-wishlist", openFromFooter);
  }, []);
  const announcementDismissed = useDismissedAnnouncement(data.announcement?.id);
  const saved = new Set(wishlistIds ? wishlistIds.split(",") : []);
  const closeShop = () => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); setShopOpen(false); };
  const unlockPage = () => { if (document.body.classList.contains("header-modal-open")) { document.body.classList.remove("header-modal-open"); document.body.style.removeProperty("--semantic-header-scroll-lock-top"); window.scrollTo(0, lockedScroll.current); } };
  const openOverlay = (next: Exclude<Overlay, null>, element: HTMLElement) => { closeShop(); opener.current = element; setOverlay(next); };
  const closeOverlay = () => { dialog.current?.close(); setOverlay(null); };
  useEffect(() => {
    const onHistoryChange = () => { closeShop(); closeOverlay(); };
    window.addEventListener("popstate", onHistoryChange);
    return () => window.removeEventListener("popstate", onHistoryChange);
  }, []);
  useEffect(() => {
    const node = dialog.current;
    if (overlay && node && !node.open) node.showModal();
    if (overlay && !document.body.classList.contains("header-modal-open")) { lockedScroll.current = window.scrollY; document.body.style.setProperty("--semantic-header-scroll-lock-top", `${-lockedScroll.current}px`); document.body.classList.add("header-modal-open"); }
    if (!overlay && node?.open) node.close();
    if (!overlay) unlockPage();
  }, [overlay]);
  useEffect(() => () => unlockPage(), []);
  useEffect(() => {
    if (!shopOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeShop(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shopOpen]);
  useEffect(() => {
    const listener = () => { if (window.innerWidth >= 1280 && overlay === "menu") closeOverlay(); if (window.innerWidth < 1280) closeShop(); };
    window.addEventListener("resize", listener);
    return () => window.removeEventListener("resize", listener);
  }, [overlay]);
  useEffect(() => () => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); }, []);
  useEffect(() => {
    lastScrollY.current = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (overlay || shopOpen || document.body.classList.contains("header-modal-open")) {
        setHiddenOnScroll(false);
        return;
      }
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastScrollY.current;
      if (currentY <= 72) {
        setHiddenOnScroll(false);
        lastScrollY.current = currentY;
        return;
      }
      if (delta > 8) {
        setHiddenOnScroll(true);
        lastScrollY.current = currentY;
      } else if (delta < -8) {
        setHiddenOnScroll(false);
        lastScrollY.current = currentY;
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [overlay, shopOpen]);
  const scheduleOpen = () => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); hoverTimer.current = window.setTimeout(() => setShopOpen(true), Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--semantic-header-hover-intent"))); };
  const scheduleClose = () => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); hoverTimer.current = window.setTimeout(() => setShopOpen(false), Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--semantic-header-exit-intent"))); };
  const nav = (href: string, label: string) => <Link href={href} onClick={closeShop}>{label}</Link>;
  const isHeaderHidden = hiddenOnScroll && !overlay && !shopOpen;
  return <header className="site-header" data-hidden={isHeaderHidden || undefined} onPointerLeave={event => { if (event.pointerType === "mouse" && shopOpen) scheduleClose(); }}>
    {data.announcement && !announcementDismissed && <div className="header-announcement"><div className="header-announcement-message">{data.announcement.destination ? <Link href={data.announcement.destination}>{data.announcement.message}</Link> : <span>{data.announcement.message}</span>}</div>{data.announcement.dismissible && <button className="header-icon" aria-label="Dismiss announcement" onClick={() => { try { sessionStorage.setItem(`announcement:${data.announcement!.id}`, "dismissed"); window.dispatchEvent(new Event("announcement-change")); } catch { document.querySelector<HTMLElement>(".header-announcement")?.remove(); } }}><X aria-hidden /></button>}</div>}
    <div className="header-row">
      <div className="header-mobile-left"><button className="header-icon" aria-label="Open navigation" onClick={event => openOverlay("menu", event.currentTarget)}><Menu aria-hidden /></button><button className="header-icon" aria-label="Search products" onClick={event => openOverlay("search", event.currentTarget)}><Search aria-hidden /></button></div>
      <Link href="/" className="header-brand" aria-label={`${data.brand} home`}><Image className="header-brand-wide" src="/brand/montagepk-header.webp" alt="" width={1261} height={283} priority /><Image className="header-brand-icon" src="/brand/montagepk-icon.webp" alt="" width={294} height={283} priority /></Link>
      <nav className="header-desktop-nav" aria-label="Primary navigation"><button className="header-shop-trigger" aria-expanded={shopOpen} aria-controls={shopOpen ? "header-shop-panel" : undefined} onClick={() => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); setShopOpen(value => !value); }} onPointerEnter={event => { if (event.pointerType === "mouse") scheduleOpen(); }}>Shop <ChevronDown aria-hidden /></button>{nav("/products?sort=new", "New Arrivals")}{nav("/products?offers=1", "Offers")}<button className="header-nav-unavailable" title="Order tracking is not configured" disabled>Track Order</button></nav>
      <div className="header-actions"><button className="header-search-trigger" onClick={event => openOverlay("search", event.currentTarget)}><Search aria-hidden /><span>Search products…</span></button><button className="header-icon header-wishlist" aria-label="Open wishlist" onClick={event => openOverlay("wishlist", event.currentTarget)}><Heart aria-hidden /></button><Link href="/cart" className="header-icon header-cart" aria-label={`View cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`} onClick={closeShop}><ShoppingBag aria-hidden />{cartCount > 0 && <span className="header-cart-count">{cartCount > 99 ? "99+" : cartCount}</span>}</Link></div>
    </div>
    {shopOpen && <><button className="header-shop-backdrop" aria-label="Close Shop menu" onClick={closeShop} /><div id="header-shop-panel" className="header-mega" onPointerEnter={() => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); }} onPointerLeave={event => { if (event.pointerType === "mouse") scheduleClose(); }} onKeyDown={event => { if (event.key === "Escape") closeShop(); }}><section><h2>Shop by category</h2><Link className="header-shop-all" href="/products" onClick={closeShop}>Shop all products <ArrowRight aria-hidden /></Link>{data.categories.map(category => <Link key={category.id} href={`/products?category=${encodeURIComponent(category.slug)}`} onClick={closeShop}>{category.name}</Link>)}</section><section><h2>Discover</h2><Link href="/products?sort=new" onClick={closeShop}><Sparkles aria-hidden /> New Arrivals</Link>{data.hasFeatured && <Link href="/products?featured=1" onClick={closeShop}><Heart aria-hidden /> Featured Products</Link>}<Link href="/products?offers=1" onClick={closeShop}><Tag aria-hidden /> Current Offers</Link></section>{data.features.map(feature => <FeatureCard key={feature.href} feature={feature} onNavigate={closeShop} />)}</div></>}
    <dialog ref={dialog} className={`header-dialog header-dialog-${overlay ?? "none"}`} aria-labelledby="header-dialog-heading" onClose={() => { setOverlay(null); opener.current?.focus(); }}>
      {overlay === "menu" && <><div className="header-drawer-top"><Link href="/" className="header-brand" aria-label={`${data.brand} home`} onClick={closeOverlay}><Image className="header-brand-wide" src="/brand/montagepk-header.webp" alt="" width={1261} height={283} /><Image className="header-brand-icon" src="/brand/montagepk-icon.webp" alt="" width={294} height={283} /></Link><button className="header-icon header-close" aria-label="Close navigation" onClick={closeOverlay}><X aria-hidden /></button></div><div className="header-drawer-scroll"><button className="header-drawer-search" onClick={() => setOverlay("search")}><Search aria-hidden /> Search products…</button><Link className="header-shop-all" href="/products" onClick={closeOverlay}><ShoppingBag aria-hidden /> Shop all products <ArrowRight aria-hidden /></Link><section><h2 id="header-dialog-heading">Shop by category</h2>{data.categories.map(category => <Link className="header-drawer-row" key={category.id} href={`/products?category=${encodeURIComponent(category.slug)}`} onClick={closeOverlay}><CategoryTile slug={category.slug} /><span>{category.name}</span><ChevronRight aria-hidden /></Link>)}</section><section><h2>Discover</h2><Link className="header-drawer-row" href="/products?sort=new" onClick={closeOverlay}><span className="header-tile"><Sparkles aria-hidden /></span><span>New Arrivals<small>Latest additions</small></span><ChevronRight aria-hidden /></Link>{data.hasFeatured && <Link className="header-drawer-row" href="/products?featured=1" onClick={closeOverlay}><span className="header-tile"><Heart aria-hidden /></span><span>Featured Products<small>Selected demo products</small></span><ChevronRight aria-hidden /></Link>}<Link className="header-drawer-row" href="/products?offers=1" onClick={closeOverlay}><span className="header-tile"><Tag aria-hidden /></span><span>Current Offers<small>Products with current discounts</small></span><ChevronRight aria-hidden /></Link></section>{data.features.length > 0 && <section><h2>Featured categories</h2><div className="header-drawer-features">{data.features.map(feature => <FeatureCard key={feature.href} feature={feature} onNavigate={closeOverlay} />)}</div></section>}<section><h2>Help & information</h2><button className="header-drawer-row" onClick={() => setOverlay("wishlist")}><span className="header-tile"><Heart aria-hidden /></span><span>My wishlist</span><ChevronRight aria-hidden /></button></section>{(data.whatsappUrl || data.whatsappNumber) ? <a className="header-support" href={data.whatsappUrl || `https://wa.me/${data.whatsappNumber}?text=${encodeURIComponent("Hello, I need help with a product.")}`} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden /> Chat on WhatsApp</a> : <p className="header-unavailable"><MessageCircle aria-hidden /> WhatsApp support is not configured.</p>}</div></>}
      {overlay === "search" && <SearchContent close={closeOverlay} />}
      {overlay === "wishlist" && <div className="header-simple-dialog"><div className="header-dialog-title"><h2 id="header-dialog-heading">My wishlist</h2><button className="header-icon header-close" aria-label="Close wishlist" onClick={closeOverlay}><X aria-hidden /></button></div><p>{saved.size ? `${saved.size} item(s) saved on this device.` : "Your wishlist is empty."}</p>{data.products.filter(item => saved.has(item.id)).map(item => <Link className="header-list-link" key={item.id} href={`/products/${item.slug}`} onClick={closeOverlay}>{item.name}<ChevronRight aria-hidden /></Link>)}<Link href="/products" onClick={closeOverlay}>Browse products <ArrowRight aria-hidden /></Link></div>}
    </dialog>
  </header>;
}
