"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import "./whatsapp-float.css";

export default function WhatsappFloat({ href }: { href: string }) {
  const pathname = usePathname();
  const [purchaseBarHeight, setPurchaseBarHeight] = useState<number | null>(null);

  useEffect(() => {
    if (!pathname?.startsWith("/products/")) return;

    let bar: HTMLElement | null = null;
    let sizeObserver: ResizeObserver | null = null;
    let stateObserver: MutationObserver | null = null;
    const update = () => {
      if (!bar || window.innerWidth > 767 || bar.dataset.footerVisible === "true" || getComputedStyle(bar).position !== "fixed") {
        setPurchaseBarHeight(null);
        return;
      }
      setPurchaseBarHeight(Math.ceil(window.innerHeight - bar.getBoundingClientRect().top));
    };
    const attach = () => {
      const next = document.querySelector<HTMLElement>(".purchase-wrap");
      if (next === bar) return;
      sizeObserver?.disconnect();
      stateObserver?.disconnect();
      bar = next;
      if (!bar) {
        setPurchaseBarHeight(null);
        return;
      }
      sizeObserver = new ResizeObserver(update);
      sizeObserver.observe(bar);
      stateObserver = new MutationObserver(update);
      stateObserver.observe(bar, { attributes: true, attributeFilter: ["data-footer-visible"] });
      update();
    };
    const pageObserver = new MutationObserver(attach);
    pageObserver.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", update);
    attach();
    return () => {
      pageObserver.disconnect();
      sizeObserver?.disconnect();
      stateObserver?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [pathname]);

  if (!href || pathname?.startsWith("/admin") || pathname === "/checkout" || pathname?.startsWith("/checkout/")) {
    return null;
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="whatsapp-float"
      aria-label="Chat with us on WhatsApp"
      style={pathname?.startsWith("/products/") && purchaseBarHeight !== null ? { bottom: `calc(${purchaseBarHeight}px + 12px)` } : undefined}
    >
      <span className="whatsapp-float-icon" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
          <path d="M16 3C8.82 3 3 8.82 3 16c0 2.29.6 4.53 1.74 6.5L3 29l6.68-1.75A12.94 12.94 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3Zm0 23.62c-2.01 0-3.98-.54-5.7-1.56l-.41-.24-3.96 1.04 1.06-3.86-.27-.42A10.58 10.58 0 0 1 5.38 16C5.38 10.14 10.14 5.38 16 5.38S26.62 10.14 26.62 16 21.86 26.62 16 26.62Zm5.81-7.93c-.32-.16-1.88-.93-2.17-1.03-.29-.11-.5-.16-.71.16-.21.32-.82 1.03-1 1.24-.18.21-.37.24-.69.08-.32-.16-1.34-.49-2.55-1.57-.94-.84-1.58-1.88-1.76-2.2-.18-.32-.02-.49.14-.65.14-.14.32-.37.48-.55.16-.18.21-.32.32-.53.11-.21.05-.4-.03-.55-.08-.16-.71-1.72-.98-2.35-.26-.62-.52-.54-.71-.55h-.61c-.21 0-.55.08-.84.4-.29.32-1.11 1.08-1.11 2.64 0 1.56 1.13 3.06 1.29 3.27.16.21 2.23 3.41 5.41 4.78.76.33 1.35.52 1.81.67.76.24 1.45.21 2 .13.61-.09 1.88-.77 2.14-1.51.26-.74.26-1.38.18-1.51-.08-.13-.29-.21-.61-.37Z" />
        </svg>
      </span>
      <span className="whatsapp-float-label">WhatsApp</span>
    </a>
  );
}
