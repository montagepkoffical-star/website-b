"use client";

import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import {
  META_PIXEL_ID,
  captureFbclidFromUrl,
  captureUtmFromUrl,
  getOrCreateExternalId,
  syncAttributionCookiesViaHttp,
} from "./meta-attribution.client";

export { META_PIXEL_ID };

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

function UtmSearchCapture() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchString = searchParams?.toString() ?? "";

  useEffect(() => {
    const fbclid = captureFbclidFromUrl();
    const utm = captureUtmFromUrl(searchString ? `?${searchString}` : "");
    syncAttributionCookiesViaHttp(fbclid, utm);
  }, [pathname, searchString]);

  return null;
}

export function MetaPixel() {
  const pathname = usePathname();
  const initialPath = useRef(true);

  useEffect(() => {
    const externalId = getOrCreateExternalId();
    if (externalId && window.fbq) {
      window.fbq("init", META_PIXEL_ID, { external_id: externalId });
    }
    if (initialPath.current) {
      initialPath.current = false;
      return;
    }
    window.fbq?.("track", "PageView");
  }, [pathname]);

  return (
    <>
      <Suspense fallback={null}>
        <UtmSearchCapture />
      </Suspense>
      <Script id="meta-pixel" strategy="afterInteractive">{`
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
    (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    (function(){
      var extId='';
      try{
        var m=document.cookie.match(/(?:^|;\\s*)mpk_ext_id=([^;]+)/);
        if(m&&m[1])extId=decodeURIComponent(m[1]);
        if(!/^[A-Za-z0-9_-]{8,120}$/.test(extId)){
          extId=localStorage.getItem('mpk_ext_id')||'';
        }
        if(!/^[A-Za-z0-9_-]{8,120}$/.test(extId)){
          extId='mpk_'+(crypto.randomUUID?crypto.randomUUID().replace(/-/g,''):String(Date.now())+String(Math.random()).slice(2,10));
        }
        localStorage.setItem('mpk_ext_id',extId);
      }catch(e){}
      if(extId){fbq('init','${META_PIXEL_ID}',{external_id:extId});}else{fbq('init','${META_PIXEL_ID}');}
      fbq('track','PageView');
    })();
  `}</Script>
    </>
  );
}
