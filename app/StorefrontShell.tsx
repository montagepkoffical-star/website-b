"use client";

import { usePathname } from "next/navigation";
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
