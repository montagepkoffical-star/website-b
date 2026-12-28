"use client";

import { Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

export type FooterLink = { label: string; href?: string; action?: "wishlist" };

function FooterGroup({ title, links, initiallyOpen }: { title: string; links: FooterLink[]; initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const id = useId();
  return <section className="footer-link-group" data-open={open}>
    <h2><span className="footer-group-title-desktop">{title}</span><button className="footer-group-toggle" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>{title}{open ? <Minus aria-hidden /> : <Plus aria-hidden />}</button></h2>
    <div id={id} className="footer-group-links">{links.map(link => link.href ? <Link key={link.label} href={link.href}>{link.label}</Link> : link.action === "wishlist" ? <button key={link.label} type="button" onClick={event => window.dispatchEvent(new CustomEvent("footer-open-wishlist", { detail: event.currentTarget }))}>{link.label}</button> : null)}</div>
  </section>;
}

export default function FooterNavigation({ featured }: { featured: boolean }) {
  const explore: FooterLink[] = [
    { label: "Shop all products", href: "/products" },
    { label: "New arrivals", href: "/products?sort=new" },
    ...(featured ? [{ label: "Featured products", href: "/products?featured=1" }] : []),
    { label: "Current offers", href: "/products?offers=1" },
  ];
  const care: FooterLink[] = [
    { label: "Review cart & checkout", href: "/checkout" },
    { label: "My wishlist", action: "wishlist" },
    { label: "Return & Refund Policy", href: "/return-refund-policy" },
    { label: "Privacy Policy", href: "/privacy-policy" },
  ];
  return <nav className="footer-navigation" aria-label="Footer navigation"><FooterGroup title="Explore" links={explore} initiallyOpen={false} /><FooterGroup title="Customer care" links={care} initiallyOpen /></nav>;
}
