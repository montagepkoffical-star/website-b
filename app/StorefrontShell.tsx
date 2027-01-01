"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

export default function StorefrontShell({
  header,
  footer,
  extras,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  extras: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  useLayoutEffect(() => {
    if (pathname?.startsWith("/admin") && previousPath.current && !previousPath.current.startsWith("/admin")) {
      // Clarity is already running in this document. A full navigation creates
      // a fresh admin document where the storefront tracker is never mounted.
      window.location.replace(window.location.href);
    }
    previousPath.current = pathname;
  }, [pathname]);
  if (pathname?.startsWith("/admin")) {
    return <>{children}</>;
  }
  return (
    <>
      {header}
      {children}
      {footer}
      {extras}
    </>
  );
}
