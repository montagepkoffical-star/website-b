import Link from "next/link";
import { ArrowUpRight, MessageCircle, PackageOpen, ShieldCheck, Truck } from "lucide-react";

type Props = { shippingSummary?:string; returnsSummary?:string; paymentSummary?:string; whatsappNumber?:string; whatsappUrl?:string };
export default function StoreBenefitsSection({shippingSummary,returnsSummary,paymentSummary,whatsappNumber,whatsappUrl}:Props) {
  const whatsappHref = whatsappUrl || (whatsappNumber ? `https://wa.me/${whatsappNumber}` : undefined);
  const cards = [
    shippingSummary && {title:"Delivery, made clear.",body:shippingSummary,label:"Delivery information",href:"#footer-shipping-info",icon:Truck},
    {title:"Returns, without surprises.",body:returnsSummary || "Unused regular-price items can be returned within 7 days of delivery. Report damaged or defective items within 48 hours.",label:"Return & Refund Policy",href:"/return-refund-policy",icon:PackageOpen},
    paymentSummary && {title:"Payment peace of mind.",body:paymentSummary,label:"Payment options",href:"/checkout",icon:ShieldCheck},
    whatsappHref && {title:"We're here to help.",body:"Questions about a product or order? Contact our team on WhatsApp.",label:"Chat on WhatsApp",href:whatsappHref,icon:MessageCircle},
  ].filter((item): item is Exclude<typeof item, string | undefined> => typeof item === "object");
  if (!cards.length) return null;
  return <section className="home-section home-benefits" aria-labelledby="home-benefits-title"><div className="home-benefits-panel"><div className="home-section-heading"><div><h2 id="home-benefits-title">Shop with confidence.</h2><p>From choosing your favorites to receiving your order, we&apos;re here to make shopping simpler.</p></div></div><div className="home-benefits-grid">{cards.map(card => { const Icon=card.icon; return <article key={card.title} className="home-benefit-card"><div className="home-benefit-top"><span className="home-benefit-icon"><Icon aria-hidden="true" /></span><div><h3>{card.title}</h3><p>{card.body}</p></div></div>{card.href.startsWith("https:") ? <a href={card.href} target="_blank" rel="noopener noreferrer">{card.label}<ArrowUpRight aria-hidden="true" /></a> : <Link href={card.href}>{card.label}<ArrowUpRight aria-hidden="true" /></Link>}</article>; })}</div></div></section>;
}
