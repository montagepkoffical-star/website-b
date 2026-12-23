"use client";

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { useEffect, useState, type ComponentProps, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";

function plainClick(event: { button: number; altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) {
  return event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

export function useProductOpening() {
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    if (!opening) return;
    const timeout = window.setTimeout(() => setOpening(false), 10000);
    return () => window.clearTimeout(timeout);
  }, [opening]);
  return {
    opening,
    openingEvents: {
      onPointerDown: (event: PointerEvent<HTMLAnchorElement>) => { if (plainClick(event)) setOpening(true); },
      onPointerCancel: () => setOpening(false),
      onKeyDown: (event: KeyboardEvent<HTMLAnchorElement>) => { if (event.key === "Enter" && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) setOpening(true); },
      onClick: (event: MouseEvent<HTMLAnchorElement>) => { if (!event.defaultPrevented && plainClick(event)) setOpening(true); },
    },
  };
}

type Props = Omit<ComponentProps<typeof Link>, "href"> & { href: string; openingLabel?: string };

export default function ProductOpeningLink({ children, className, openingLabel = "Opening product…", onClick, onPointerDown, onPointerCancel, onKeyDown, ...props }: Props) {
  const { opening, openingEvents } = useProductOpening();
  return <Link {...props} className={`${className ?? ""} product-opening-link`.trim()} aria-busy={opening}
    onPointerDown={event => { onPointerDown?.(event); if (!event.defaultPrevented) openingEvents.onPointerDown(event); }}
    onPointerCancel={event => { onPointerCancel?.(event); openingEvents.onPointerCancel(); }}
    onKeyDown={event => { onKeyDown?.(event); if (!event.defaultPrevented) openingEvents.onKeyDown(event); }}
    onClick={event => { onClick?.(event); openingEvents.onClick(event); }}>
    {children}{opening && <span className="product-opening-indicator" role="status"><LoaderCircle aria-hidden />{openingLabel}</span>}
  </Link>;
}
