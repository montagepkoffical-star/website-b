"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, Heart, Play, ZoomIn, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ProductMedia } from "./types";

export default function ProductGallery({ media, name, productId, activeVariantId }: { media: ProductMedia[]; name: string; productId: string; activeVariantId?: string }) {
  const [selection, setSelection] = useState<{ variantId?: string; index: number }>(() => ({ variantId: activeVariantId, index: Math.max(0, media.findIndex(item => item.mediaType === "video")) }));
  const [broken, setBroken] = useState<string[]>([]);
  const [loaded, setLoaded] = useState<string[]>([]);
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);
  const saved = useSyncExternalStore(callback => {
    window.addEventListener("storage", callback);
    window.addEventListener("wishlist-change", callback);
    return () => { window.removeEventListener("storage", callback); window.removeEventListener("wishlist-change", callback); };
  }, () => localStorage.getItem(`wishlist:${productId}`) === "1", () => false);
  const dialog = useRef<HTMLDialogElement>(null);
  const stageImageRef = useRef<HTMLImageElement | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swipedUntil = useRef(0);
  const defaultIndex = Math.max(0, media.findIndex(item => item.mediaType === "video"));
  const rawIndex = selection.variantId === activeVariantId ? selection.index : defaultIndex;
  const currentIndex = Math.min(rawIndex, Math.max(0, media.length - 1));
  const active = media[currentIndex];
  const imageIndices = media.flatMap((item, index) => item.mediaType === "video" ? [] : [index]);
  const zoomPosition = zoomIndex === null ? -1 : imageIndices.indexOf(zoomIndex);
  const zoomMedia = zoomIndex === null ? undefined : media[zoomIndex];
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
  const openZoom = () => {
    if (!active || active.mediaType === "video") return;
    setZoomIndex(currentIndex);
    dialog.current?.showModal();
  };
  const shiftZoom = (delta: -1 | 1) => {
    const nextPosition = Math.max(0, Math.min(imageIndices.length - 1, zoomPosition + delta));
    if (imageIndices[nextPosition] !== undefined) setZoomIndex(imageIndices[nextPosition]);
  };
  const onTouchStart = (event: React.TouchEvent) => {
    touchStart.current = { x: event.touches[0]?.clientX ?? 0, y: event.touches[0]?.clientY ?? 0 };
  };
  const onTouchEnd = (event: React.TouchEvent, zoom: boolean) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    swipedUntil.current = Date.now() + 350;
    if (zoom) shiftZoom(dx < 0 ? 1 : -1);
    else if (dx < 0) next();
    else previous();
  };
  const renderMedia = (item: ProductMedia | undefined, index: number, zoom = false) => item?.mediaType === "video"
    ? <video key={item.id} className="gallery-video" src={item.src} poster={item.poster} controls autoPlay={!zoom} muted playsInline loop preload={zoom ? "metadata" : "auto"} aria-label={item.alt}>Your browser does not support video playback.</video>
    : item && !broken.includes(item.id)
    ? <>
        {!loaded.includes(item.id) && <div className="gallery-loading" aria-hidden="true" />}
        <Image ref={zoom ? undefined : stageImageRef} key={item.id} src={item.src} alt={item.alt} fill sizes={zoom ? "100vw" : "(min-width: 1024px) 58vw, 100vw"} className={`gallery-image${loaded.includes(item.id) ? "" : " gallery-image-pending"}`} loading={zoom || index === 0 ? "eager" : "lazy"} fetchPriority={!zoom && index === 0 ? "high" : "low"} decoding="async" onLoad={() => setLoaded(values => values.includes(item.id) ? values : [...values, item.id])} onError={() => setBroken(values => values.includes(item.id) ? values : [...values, item.id])} />
      </>
    : <div className="gallery-empty" role="img" aria-label="Product image unavailable"><span>Product image unavailable</span><small>Original product media has not been supplied.</small></div>;
  return <div className="gallery">
    <div className="gallery-stage" tabIndex={media.length > 1 ? 0 : -1} onKeyDown={event => { if (event.key === "ArrowLeft") previous(); if (event.key === "ArrowRight") next(); }}
      onTouchStart={onTouchStart} onTouchEnd={event => onTouchEnd(event, false)} onTouchCancel={() => { touchStart.current = null; }}>
      {renderMedia(active, currentIndex)}
      {active && active.mediaType !== "video" && <button className="gallery-open-image" aria-label={`View ${active.alt} full screen`} onClick={() => { if (Date.now() >= swipedUntil.current) openZoom(); }} />}
      <button className="icon-button gallery-wishlist" aria-label={saved ? "Remove from guest wishlist" : "Save to guest wishlist"} aria-pressed={saved} onClick={() => { try { if (saved) localStorage.removeItem(`wishlist:${productId}`); else localStorage.setItem(`wishlist:${productId}`, "1"); window.dispatchEvent(new Event("wishlist-change")); } catch {} }}><Heart aria-hidden fill={saved ? "currentColor" : "none"} /></button>
      {active && active.mediaType !== "video" && <button className="icon-button gallery-zoom" aria-label="View product image full screen" onClick={openZoom}><ZoomIn aria-hidden /></button>}
      {media.length > 1 && <div className="gallery-navigation"><span className="gallery-count">{String(currentIndex + 1).padStart(2, "0")} / {String(media.length).padStart(2, "0")}</span><button className="icon-button gallery-arrow" aria-label="Previous image" disabled={currentIndex === 0} onClick={previous}><ChevronLeft aria-hidden /></button><button className="icon-button gallery-arrow" aria-label="Next image" disabled={currentIndex === media.length - 1} onClick={next}><ChevronRight aria-hidden /></button></div>}
    </div>
    {media.length > 1 && <div className="gallery-thumbs" aria-label="Product media">{media.map((item, i) => <button key={item.id} className="gallery-thumb" aria-label={`Show ${item.mediaType === "video" ? "video" : "image"} ${i + 1}: ${item.alt}`} aria-current={currentIndex === i ? "true" : undefined} onClick={() => setSelection({ variantId: activeVariantId, index: i })}>{item.mediaType === "video" ? <Play aria-hidden /> : <Image src={item.src} alt="" fill sizes="96px" className="gallery-image" onError={() => setBroken(values => values.includes(item.id) ? values : [...values, item.id])} />}</button>)}</div>}
    <dialog ref={dialog} className="zoom-dialog" aria-label={`Enlarged image of ${name}`} onClose={() => setZoomIndex(null)} onKeyDown={event => { if (event.key === "ArrowLeft") shiftZoom(-1); if (event.key === "ArrowRight") shiftZoom(1); }} onTouchStart={onTouchStart} onTouchEnd={event => onTouchEnd(event, true)} onTouchCancel={() => { touchStart.current = null; }}><button className="icon-button zoom-close" aria-label="Close enlarged image" onClick={() => dialog.current?.close()}><X aria-hidden /></button><div className="zoom-media">{renderMedia(zoomMedia, zoomIndex ?? 0, true)}</div>{imageIndices.length > 1 && <div className="zoom-controls"><button className="icon-button" aria-label="Previous image" disabled={zoomPosition <= 0} onClick={() => shiftZoom(-1)}><ChevronLeft aria-hidden /></button><span>{zoomPosition + 1} / {imageIndices.length}</span><button className="icon-button" aria-label="Next image" disabled={zoomPosition >= imageIndices.length - 1} onClick={() => shiftZoom(1)}><ChevronRight aria-hidden /></button></div>}</dialog>
  </div>;
}
