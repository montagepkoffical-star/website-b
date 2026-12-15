import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { CardData } from "../catalog.server";

export default function HomepageHero({media}:{media?:CardData["media"]}) {
  return <section className="home-hero" aria-labelledby="home-title"><div className="home-hero-copy">
    <h1 id="home-title">Everyday,<br /> made better.</h1>
    <p>Discover thoughtfully selected essentials for your home, kitchen, tech and life on the go.</p>
    <div className="home-hero-actions"><Link className="home-action home-action-primary" href="/products">Shop all products <ArrowUpRight aria-hidden="true" /></Link><Link className="home-action home-action-outline" href="/categories">Explore categories</Link></div>
  </div>{media && <div className="home-hero-media"><Image src={media.src} alt={media.alt} fill sizes="(max-width: 1023px) 100vw, 55vw" loading="eager" fetchPriority="high" /></div>}</section>;
}
