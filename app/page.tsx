import type { Metadata } from "next";
import { catalogConfigured, getCatalogProducts, getCategoryDirectory } from "./catalog.server";
import { getFooterPublicData } from "./footer/footer.repository";
import { getHomepageExtras } from "./homepage/homepage.server";
import HomepageHero from "./homepage/HomepageHero";
import FeaturedProductsSection from "./homepage/FeaturedProductsSection";
import EditorialShoppingSection from "./homepage/EditorialShoppingSection";
import StoreBenefitsSection from "./homepage/StoreBenefitsSection";
import CustomerReviewsSection from "./homepage/CustomerReviewsSection";
import FaqSection from "./homepage/FaqSection";
import { ShopByCategorySection } from "./categories/CategoryViews";
import "./categories/categories.css";
import "./homepage/homepage.css";

export const metadata: Metadata = {
  title: "MONTAGEPK | Everyday, made better.",
  description: "Thoughtfully selected essentials for your home, kitchen, tech and life on the go.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  const [catalog, directory, extras, policies] = await Promise.allSettled([
    catalogConfigured() ? getCatalogProducts(100) : Promise.resolve([]),
    catalogConfigured() ? getCategoryDirectory() : Promise.resolve({ categories: [], total: 0 }),
    getHomepageExtras(),
    getFooterPublicData(),
  ]);
  const products = catalog.status === "fulfilled" ? catalog.value : [];
  const categories = directory.status === "fulfilled" ? directory.value : { categories: [], total: 0 };
  const content = extras.status === "fulfilled" ? extras.value : { reviews: [], faqs: [], whatsappNumber: undefined, paymentSummary: undefined };
  const policy = policies.status === "fulfilled" ? policies.value : {};
  const sampleReviews = products.slice(0, 3).map((product, index) => ({
    id: `sample-${product.id}`,
    product_id: product.id,
    rating: [5, 4, 5][index],
    display_name: "Illustrative sample",
    title: ["A useful everyday find", "Easy to choose", "One for the shortlist"][index],
    body: [
      "I liked being able to see the product details and current price together. It made choosing an everyday item feel simple.",
      "The product page made it easy to review the available options before adding my choice to the cart.",
      "I could save the item to my wishlist and come back to compare it with other finds later.",
    ][index],
    published_at: null,
    sample: true,
  }));
  return <main className="homepage">
    <HomepageHero media={products.find(item => item.slug === "demo-solid-bottle")?.media} />
    <ShopByCategorySection categories={categories.categories.filter(item => !item.parentId).slice(0, 5)} total={categories.total} />
    <FeaturedProductsSection products={products} />
    <EditorialShoppingSection products={products} campaign={content.editorial} />
    <StoreBenefitsSection shippingSummary={policy.shippingSummary} returnsSummary={policy.returnsSummary} paymentSummary={content.paymentSummary} whatsappNumber={content.whatsappNumber} />
    <CustomerReviewsSection reviews={content.reviews.length >= 3 ? content.reviews : sampleReviews} products={products} />
    <FaqSection items={content.faqs} whatsappNumber={content.whatsappNumber} />
  </main>;
}
