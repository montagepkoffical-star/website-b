"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import type { CardData } from "../catalog.server";
import { formatMoney } from "../product-hero/utils";
import type { EditorialCampaign } from "./homepage.server";
import ProductOpeningLink from "../ProductOpeningLink";

export default function EditorialShoppingSection({products,campaign}:{products:CardData[];campaign?:EditorialCampaign}) {
  const [selected,setSelected]=useState<string|null>(null);
  if(!campaign)return null;
  const entries=campaign.links.flatMap(link=>{const product=products.find(item=>item.id===link.product_id);return product?[{link,product}]:[];});
  if(!entries.length)return null;
  return <section className="home-section home-editorial" aria-labelledby="home-editorial-title"><div className="home-editorial-photo">
    <picture><source media="(max-width: 767px)" srcSet={campaign.mobile_media_path} width="1086" height="1448" />
      <img src={campaign.desktop_media_path} alt={campaign.media_alt} width="1402" height="1122" loading="lazy" /></picture>
    {entries.map(({link,product},i)=>link.desktop_x!==null&&link.desktop_y!==null&&link.mobile_x!==null&&link.mobile_y!==null?<span className="home-editorial-markers" key={product.id}><button type="button" className="home-editorial-hotspot desktop" style={{"--hotspot-x":`${link.desktop_x*100}%`,"--hotspot-y":`${link.desktop_y*100}%`} as React.CSSProperties} aria-label={`Highlight ${product.name}`} aria-pressed={selected===product.id} onClick={()=>setSelected(product.id)}>{i+1}</button><button type="button" className="home-editorial-hotspot mobile" style={{"--hotspot-x":`${link.mobile_x*100}%`,"--hotspot-y":`${link.mobile_y*100}%`} as React.CSSProperties} aria-label={`Highlight ${product.name}`} aria-pressed={selected===product.id} onClick={()=>setSelected(product.id)}>{i+1}</button></span>:null)}
  </div><div className="home-editorial-panel"><h2 id="home-editorial-title">{campaign.heading}</h2><p>{campaign.body}</p><div className="home-editorial-products">{entries.map(({product})=><ProductOpeningLink key={product.id} className="home-editorial-product" data-selected={selected===product.id} href={`/products/${product.slug}`}>{product.media&&<span className="home-editorial-thumb"><Image src={product.media.src} alt="" fill sizes="96px" /></span>}<span className="home-editorial-product-copy"><strong>{product.name}</strong>{product.attribute&&<small>{product.attribute}</small>}<b>{formatMoney(product.priceMinor,product.currency)}</b></span><ArrowUpRight aria-hidden="true" /></ProductOpeningLink>)}</div><Link className="home-action home-action-primary" href={`/products?category=${encodeURIComponent(campaign.categorySlug)}`}>Explore {campaign.categorySlug.replaceAll("-"," ")} <ArrowUpRight aria-hidden="true" /></Link></div></section>;
}
