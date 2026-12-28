import { ChevronDown, MessageCircle } from "lucide-react";
import type { Faq } from "./homepage.server";

export default function FaqSection({items,whatsappNumber,whatsappUrl}:{items:Faq[];whatsappNumber?:string;whatsappUrl?:string}) {
  if(!items.length)return null;
  const href = whatsappUrl || (whatsappNumber ? `https://wa.me/${whatsappNumber}` : undefined);
  return <section className="home-section home-faq" aria-labelledby="home-faq-title"><div className="home-faq-intro"><h2 id="home-faq-title">Frequently asked questions.</h2><p>Everything you need to know about shopping with us, from placing your order to receiving your favorites.</p></div><div className="home-faq-list">{items.map((item,i)=><details key={item.id} open={i===0}><summary>{item.question}<span><ChevronDown aria-hidden="true" /></span></summary><p>{item.answer}</p></details>)}</div>{href&&<div className="home-faq-support"><h3>Still have a question?</h3><p>We&apos;re here to help. Get in touch with our team and we&apos;ll help you find what you need.</p><a className="home-action home-action-primary" href={href} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" /> Chat on WhatsApp</a></div>}</section>;
}
