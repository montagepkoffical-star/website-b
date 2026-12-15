"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import type { CardData } from "../catalog.server";
import { ProductCard } from "../RecommendedProducts";

export default function FeaturedProductsSection({products}:{products:CardData[]}) {
  const collections = [
    {key:"featured",label:"Featured",items:products.filter(item => item.featured).slice(0,4)},
    {key:"new",label:"New arrivals",items:[...products].filter(item => item.publishedAt).sort((a,b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "") || a.id.localeCompare(b.id)).slice(0,4)},
    {key:"sale",label:"On sale",items:products.filter(item => item.compareAtMinor && item.compareAtMinor > item.priceMinor).slice(0,4)},
  ].filter(collection => collection.items.length);
  const [selected,setSelected] = useState("featured");
  if (!collections.length) return null;
  const active = collections.find(collection => collection.key === selected) ?? collections[0];
  return <section className="home-section home-featured" aria-labelledby="home-featured-title"><div className="home-section-heading"><div><h2 id="home-featured-title">Your next everyday favorite.</h2><p>Little upgrades for the things you do every day.</p></div><Link className="home-section-link" href="/products">Shop all products <ArrowUpRight aria-hidden="true" /></Link></div>
    {collections.length > 1 && <div className="home-tabs" aria-label="Product collections">{collections.map(collection => <button key={collection.key} type="button" aria-pressed={active.key === collection.key} onClick={() => setSelected(collection.key)}>{collection.label}</button>)}</div>}
    <div className="home-product-grid" aria-live="polite">{active.items.map(item => <ProductCard key={item.id} item={item} />)}</div>
    <Link className="home-featured-mobile-link home-action home-action-outline" href="/products">Shop all products <ArrowUpRight aria-hidden="true" /></Link>
  </section>;
}
