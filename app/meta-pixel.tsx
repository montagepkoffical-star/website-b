"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export const META_PIXEL_ID = "879231076673243";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export function MetaPixel() {
  const pathname = usePathname();
  const initialPath = useRef(true);

  useEffect(() => {
    const click = new URLSearchParams(window.location.search).get("fbclid");
    if (click && /^[A-Za-z0-9_-]{1,180}$/.test(click)) {
      sessionStorage.setItem("meta-click-v1", JSON.stringify({ fbclid: click, capturedAt: Date.now() }));
    }
    if (initialPath.current) {
      initialPath.current = false;
      return;
    }
    window.fbq?.("track", "PageView");
  }, [pathname]);

  return <Script id="meta-pixel" strategy="afterInteractive">{`
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
    (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init','${META_PIXEL_ID}');
    fbq('track','PageView');
  `}</Script>;
}
