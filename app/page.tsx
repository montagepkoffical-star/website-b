import { catalogConfigured, getPublishedProduct, getRecommendedProducts } from "./catalog.server";
import ProductHero from "./product-hero/ProductHero";
import RecommendedProducts from "./RecommendedProducts";
export const instant = false;

export default async function Home() {
  if (!catalogConfigured()) return <main className="unavailable-page"><h1>Local catalog unavailable</h1><p>Configure the isolated local Supabase project to preview products.</p></main>;
  const result = await getPublishedProduct("demo-solid-bottle");
  if (!result) return <main className="unavailable-page"><h1>Product unavailable</h1></main>;
  const recommendations = await getRecommendedProducts(result.id, result.hero.currency);
  return <><ProductHero product={result.hero} /><RecommendedProducts products={recommendations} /></>;
}
