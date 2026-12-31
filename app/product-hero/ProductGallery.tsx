"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, Heart, Play, ZoomIn, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ProductMedia } from "./types";

export default function ProductGallery({ media, name, productId, activeVariantId }: { media: ProductMedia[]; name: string; productId: string; activeVariantId?: string }) {
  const [selection, setSelection] = useState<{ variantId?: string; index: number }>({ variantId: activeVariantId, index: 0 });
  const [broken, setBroken] = useState<string[]>([]);
  const [loaded, setLoaded] = useState<string[]>([]);
  const saved = useSyncExternalStore(callback => {
    window.addEventListener("storage", callback);
    window.addEventListener("wishlist-change", callback);
    return () => { window.removeEventListener("storage", callback); window.removeEventListener("wishlist-change", callback); };
  }, () => localStorage.getItem(`wishlist:${productId}`) === "1", () => false);
  const dialog = useRef<HTMLDialogElement>(null);
  const stageImageRef = useRef<HTMLImageElement | null>(null);
  const startX = useRef<number | null>(null);
  const defaultIndex = activeVariantId
    ? Math.max(0, media.findIndex(item => item.variantId === activeVariantId && item.isPrimary))
    : 0;
  const rawIndex = selection.variantId === activeVariantId ? selection.index : defaultIndex;
  const currentIndex = Math.min(rawIndex, Math.max(0, media.length - 1));
  const active = media[currentIndex];
  useEffect(() => {
    const img = stageImageRef.current;
    if (!active || active.mediaType === "video" || !img?.complete) return;
    const id = active.id;
    queueMicrotask(() => {
      if (img.naturalWidth > 0) {
        setLoaded(values => (values.includes(id) ? values : [...values, id]));
      } else {
        setBroken(values => (values.includes(id) ? values : [...values, id]));
      }
    });
  }, [active]);
  const previous = () => setSelection({ variantId: activeVariantId, index: Math.max(0, currentIndex - 1) });
  const next = () => setSelection({ variantId: activeVariantId, index: Math.min(media.length - 1, currentIndex + 1) });
  const renderMedia = (zoom = false) => active?.mediaType === "video"
    ? <video key={active.id} className="gallery-video" src={active.src} poster={active.poster} controls autoPlay muted playsInline loop preload="metadata" aria-label={active.alt}>Your browser does not support video playback.</video>
    : active && !broken.includes(active.id)
    ? <>
        {!loaded.includes(active.id) && <div className="gallery-loading" aria-hidden="true" />}
        <Image ref={zoom ? undefined : stageImageRef} key={active.id} src={active.src} alt={active.alt} fill sizes={zoom ? "96vw" : "(min-width: 1024px) 58vw, 100vw"} className={`gallery-image${loaded.includes(active.id) ? "" : " gallery-image-pending"}`} loading={currentIndex === 0 ? "eager" : "lazy"} fetchPriority={currentIndex === 0 ? "high" : "low"} decoding="async" onLoad={() => setLoaded(values => values.includes(active.id) ? values : [...values, active.id])} onError={() => setBroken(values => values.includes(active.id) ? values : [...values, active.id])} />
      </>
    : <div className="gallery-empty" role="img" aria-label="Product image unavailable"><span>Product image unavailable</span><small>Original product media has not been supplied.</small></div>;
  return <div className="gallery">
    <div className="gallery-stage" tabIndex={media.length > 1 ? 0 : -1} onKeyDown={event => { if (event.key === "ArrowLeft") previous(); if (event.key === "ArrowRight") next(); }}
      onTouchStart={event => { startX.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={event => { if (startX.current === null) return; const delta = event.changedTouches[0].clientX - startX.current; if (Math.abs(delta) > 40) { if (delta < 0) next(); else previous(); } startX.current = null; }}>
      {renderMedia(false)}
      <button className="icon-button gallery-wishlist" aria-label={saved ? "Remove from guest wishlist" : "Save to guest wishlist"} aria-pressed={saved} onClick={() => { try { if (saved) localStorage.removeItem(`wishlist:${productId}`); else localStorage.setItem(`wishlist:${productId}`, "1"); window.dispatchEvent(new Event("wishlist-change")); } catch {} }}><Heart aria-hidden fill={saved ? "currentColor" : "none"} /></button>
      {active && active.mediaType !== "video" && <button className="icon-button gallery-zoom" aria-label="Zoom product image" onClick={() => dialog.current?.showModal()}><ZoomIn aria-hidden /></button>}
      {media.length > 1 && <div className="gallery-navigation"><span className="gallery-count">{String(currentIndex + 1).padStart(2, "0")} / {String(media.length).padStart(2, "0")}</span><button className="icon-button gallery-arrow" aria-label="Previous image" disabled={currentIndex === 0} onClick={previous}><ChevronLeft aria-hidden /></button><button className="icon-button gallery-arrow" aria-label="Next image" disabled={currentIndex === media.length - 1} onClick={next}><ChevronRight aria-hidden /></button></div>}
    </div>
    {media.length > 1 && <div className="gallery-thumbs" aria-label="Product media">{media.map((item, i) => <button key={item.id} className="gallery-thumb" aria-label={`Show ${item.mediaType === "video" ? "video" : "image"} ${i + 1}: ${item.alt}`} aria-current={currentIndex === i ? "true" : undefined} onClick={() => setSelection({ variantId: activeVariantId, index: i })}>{item.mediaType === "video" ? <Play aria-hidden /> : <Image src={item.src} alt="" fill sizes="96px" className="gallery-image" onError={() => setBroken(values => values.includes(item.id) ? values : [...values, item.id])} />}</button>)}</div>}
    <dialog ref={dialog} className="zoom-dialog" aria-label={`Enlarged image of ${name}`} onKeyDown={event => { if (event.key === "ArrowLeft") previous(); if (event.key === "ArrowRight") next(); }}><button className="icon-button zoom-close" aria-label="Close enlarged image" onClick={() => dialog.current?.close()}><X aria-hidden /></button><div className="zoom-media">{renderMedia(true)}</div>{media.length > 1 && <div className="zoom-controls"><button className="icon-button" aria-label="Previous image" disabled={currentIndex === 0} onClick={previous}><ChevronLeft aria-hidden /></button><span>{currentIndex + 1} / {media.length}</span><button className="icon-button" aria-label="Next image" disabled={currentIndex === media.length - 1} onClick={next}><ChevronRight aria-hidden /></button></div>}</dialog>
  </div>;
}
