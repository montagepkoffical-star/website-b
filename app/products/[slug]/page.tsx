import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublishedProduct, getRecommendedProducts } from "../../catalog.server";
import ProductHero from "../../product-hero/ProductHero";
import RecommendedProducts from "../../RecommendedProducts";
export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublishedProduct(slug).catch(() => null);
  if (!result) return { title: "Product unavailable | MONTAGEPK", robots: { index: false } };
  return { title: `${result.hero.name} | MONTAGEPK`, description: result.hero.description, alternates: { canonical: `/products/${slug}` } };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getPublishedProduct(slug);
  if (!result) notFound();
  const recommendations = await getRecommendedProducts(result.id, result.hero.currency);
  return <><ProductHero product={result.hero} /><RecommendedProducts products={recommendations} /></>;
}
