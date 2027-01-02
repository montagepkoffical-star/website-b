import Image from "next/image";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { ArrowRight, Headset, MessageCircle, Package, RefreshCcw, Truck } from "lucide-react";
import type { NavigationData } from "../catalog.server";
import FooterNavigation from "./FooterNavigation";
import { getFooterPublicData } from "./footer.repository";

async function getCurrentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getUTCFullYear();
}

export default async function SiteFooter({ navigation }: { navigation: NavigationData }) {
  const publicData = await getFooterPublicData();
  const supportUrl = navigation.whatsappUrl || (navigation.whatsappNumber ? `https://wa.me/${navigation.whatsappNumber}?text=${encodeURIComponent("Hello, I need help with a product or order.")}` : undefined);
  const services = [
    { title: "Delivery", subtitle: publicData.shippingSummary ? "Shipping information" : "Information not published", icon: Truck, href: publicData.shippingSummary ? "#footer-shipping-info" : undefined },
    { title: "Order tracking", subtitle: "Tracking not available", icon: Package },
    { title: "Returns & refunds", subtitle: "48-hour wrong or damaged item guarantee", icon: RefreshCcw, href: "/return-refund-policy" },
    { title: "Here to help", subtitle: supportUrl ? "Contact our team" : "Support not configured", icon: Headset, href: supportUrl },
  ];
  const year = await getCurrentYear();
  return <footer id="site-footer" className="site-footer">
    <div className="footer-services" aria-label="Store information">{services.map(service => {
      const content = <><service.icon aria-hidden strokeWidth={2} /><span><strong>{service.title}</strong><small>{service.subtitle}</small></span></>;
      return service.href ? <a key={service.title} href={service.href} className="footer-service" {...(service.href.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{content}</a> : <div key={service.title} className="footer-service footer-service-unavailable">{content}</div>;
    })}</div>
    <section className="footer-newsletter" aria-labelledby="footer-newsletter-title"><div className="footer-newsletter-content"><span className="footer-eyebrow">THE {navigation.brand.toLocaleUpperCase()} EDIT</span><h2 id="footer-newsletter-title">Good finds.<span> Better days.</span></h2><p>Discover new arrivals, everyday essentials and exclusive offers.</p><div className="footer-newsletter-form"><label className="sr-only" htmlFor="footer-newsletter-email">Your email address</label><input id="footer-newsletter-email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="Your email address" disabled /><button type="button" disabled>Subscribe <ArrowRight aria-hidden /></button></div><p className="footer-newsletter-note" role="status">Newsletter signup is not available yet.</p></div><div className="footer-newsletter-media"><Image src="/footer-editorial-products.webp" alt="LED tap light and pink lint remover in a green studio setting" fill sizes="(max-width: 767px) 100vw, 42vw" /></div></section>
    {(publicData.shippingSummary || publicData.returnsSummary) && <div className="footer-policy-summaries">{publicData.shippingSummary && <section id="footer-shipping-info"><h2>Shipping information</h2><p>{publicData.shippingSummary}</p></section>}{publicData.returnsSummary && <section id="footer-returns-info"><h2>Returns & refunds</h2><p>{publicData.returnsSummary}</p></section>}</div>}
    <div className="footer-main"><div className="footer-brand"><Link href="/" className="footer-brand-name" aria-label={`${navigation.brand} home`}><Image src="/brand/montagepk-full.webp" alt="" width={1261} height={290} /></Link><p>Thoughtfully selected everyday essentials for a simpler, better way to live.</p></div><FooterNavigation featured={navigation.hasFeatured} /><section className="footer-contact"><h2>Get in touch</h2><p>Questions about a product or an existing order? We’re here to help.</p>{supportUrl ? <a href={supportUrl} className="footer-whatsapp" target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />Chat on WhatsApp</a> : <p className="footer-unavailable">Contact details are not configured.</p>}</section></div>
    <div className="footer-wordmark" aria-hidden="true">{navigation.brand}</div>
    <Link href="/" className="footer-wordmark-logo" aria-label={`${navigation.brand} home`}><Image src="/brand/montagepk-icon.webp" alt="" width={294} height={283} /></Link>
    <div className="footer-legal">
      <span>© {year} {navigation.brand}. All rights reserved.</span>
      <nav className="footer-legal-links" aria-label="Legal policies">
        <Link href="/privacy-policy">Privacy Policy</Link>
        <Link href="/return-refund-policy">Return &amp; Refund Policy</Link>
      </nav>
    </div>
  </footer>;
}
