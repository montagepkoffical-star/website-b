import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { getPublishedProduct, getRecommendedProducts } from "../../catalog.server";
import ProductHero from "../../product-hero/ProductHero";
import type { ProductHeroData } from "../../product-hero/types";
import RecommendedProducts from "../../RecommendedProducts";
import LoadingProduct from "./loading";

const LEGACY_WIPES_40_SLUG = "car-interior-cleaning-wipes-40-pack";
const UNIFIED_WIPES_PATH = "/products/car-interior-cleaning-wipes-80-pack?variant=40-wipes";

async function ProductRecommendations({ productId, currency }: { productId: string; currency: string }) {
  const recommendations = await getRecommendedProducts(productId, currency);
  return <RecommendedProducts products={recommendations} />;
}

async function ProductHeroWithVariant({
  hero,
  searchParams,
}: {
  hero: ProductHeroData;
  searchParams: Promise<{ variant?: string | string[] }>;
}) {
  const resolved = await searchParams;
  const rawVariant = Array.isArray(resolved.variant) ? resolved.variant[0] : resolved.variant;
  const initialVariantParam = typeof rawVariant === "string" ? rawVariant.trim() || undefined : undefined;
  return <ProductHero key={initialVariantParam ?? "default"} product={hero} initialVariantParam={initialVariantParam} />;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (slug === LEGACY_WIPES_40_SLUG) {
    return {
      title: "Car Interior Cleaning Wipes (40 & 80 Wipes) | MONTAGEPK",
      alternates: { canonical: "/products/car-interior-cleaning-wipes-80-pack" },
    };
  }
  const result = await getPublishedProduct(slug).catch(() => null);
  if (!result) return { title: "Product unavailable | MONTAGEPK", robots: { index: false } };
  return {
    title: result.hero.seoTitle || `${result.hero.name} | MONTAGEPK`,
    description: result.hero.seoDescription || result.hero.description,
    alternates: { canonical: `/products/${slug}` },
  };
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variant?: string | string[] }>;
}) {
  const { slug } = await params;
  if (slug === LEGACY_WIPES_40_SLUG) {
    permanentRedirect(UNIFIED_WIPES_PATH);
  }
  const result = await getPublishedProduct(slug);
  if (!result) notFound();
  return (
    <>
      <Suspense fallback={<LoadingProduct />}>
        <ProductHeroWithVariant hero={result.hero} searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <ProductRecommendations productId={result.id} currency={result.hero.currency} />
      </Suspense>
    </>
  );
}
