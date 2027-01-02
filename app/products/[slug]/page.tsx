import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { getPublishedProduct, getRecommendedProducts } from "../../catalog.server";
import ProductHero from "../../product-hero/ProductHero";
import type { ProductHeroData } from "../../product-hero/types";
import RecommendedProducts from "../../RecommendedProducts";
import LoadingProduct from "./loading";
import ProductSocial, { type PublicReview, type SocialStats } from "./ProductSocial";

async function getSocial(productId: string): Promise<{ stats: SocialStats; reviews: PublicReview[] }> {
  const empty = { stats: { todayOrders: 0, lifetimeOrders: 0, reviewCount: 0, rewardedReviews: 0 }, reviews: [] as PublicReview[] };
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return empty;
  try {
    const [statsResponse, reviewsResponse] = await Promise.all([
      fetch(`${base}/rest/v1/rpc/product_social_stats`, { method: "POST", headers: { apikey: key, "content-type": "application/json" }, body: JSON.stringify({ p_product_id: productId }), cache: "no-store" }),
      fetch(`${base}/rest/v1/reviews?product_id=eq.${productId}&select=id,rating,display_name,body,incentive_disclosed,created_at,review_images(storage_path)&order=created_at.desc&limit=20`, { headers: { apikey: key }, cache: "no-store" }),
    ]);
    const stats = statsResponse.ok ? await statsResponse.json() as SocialStats : empty.stats;
    const rows = reviewsResponse.ok ? await reviewsResponse.json() as (PublicReview & { review_images: { storage_path: string }[] })[] : [];
    return { stats, reviews: rows.map(row => ({ ...row, image: row.review_images?.[0]?.storage_path ? `${base}/storage/v1/object/public/review-photos/${row.review_images[0].storage_path}` : undefined })) };
  } catch { return empty; }
}

const LEGACY_WIPES_40_SLUG = "car-interior-cleaning-wipes-40-pack";
const UNIFIED_WIPES_PATH = "/products/car-interior-cleaning-wipes-80-pack?variant=40-wipes";

async function ProductRecommendations({ productId, currency }: { productId: string; currency: string }) {
  const recommendations = await getRecommendedProducts(productId, currency);
  return <RecommendedProducts products={recommendations} />;
}

async function ProductHeroWithVariant({
  hero,
  searchParams,
  slug,
  stats,
}: {
  hero: ProductHeroData;
  searchParams: Promise<{ variant?: string | string[] }>;
  slug: string;
  stats: SocialStats;
}) {
  const resolved = await searchParams;
  const rawVariant = Array.isArray(resolved.variant) ? resolved.variant[0] : resolved.variant;
  const initialVariantParam = typeof rawVariant === "string" ? rawVariant.trim() || undefined : undefined;
  return <ProductHero key={initialVariantParam ?? "default"} product={hero} initialVariantParam={initialVariantParam} slug={slug} stats={stats} />;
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
  const social = await getSocial(result.id);
  return (
    <>
      <Suspense fallback={<LoadingProduct />}>
        <ProductHeroWithVariant hero={result.hero} searchParams={searchParams} slug={slug} stats={social.stats} />
      </Suspense>
      <ProductSocial productId={result.id} slug={slug} stats={social.stats} reviews={social.reviews} />
      <Suspense fallback={null}>
        <ProductRecommendations productId={result.id} currency={result.hero.currency} />
      </Suspense>
    </>
  );
}
