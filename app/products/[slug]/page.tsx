import { notFound } from "next/navigation";
import { getPublishedProduct, getRecommendedProducts } from "../../catalog.server";
import ProductHero from "../../product-hero/ProductHero";
import RecommendedProducts from "../../RecommendedProducts";
export const instant = false;

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getPublishedProduct(slug);
  if (!result) notFound();
  const recommendations = await getRecommendedProducts(result.id, result.hero.currency);
  return <><ProductHero product={result.hero} /><RecommendedProducts products={recommendations} /></>;
}
