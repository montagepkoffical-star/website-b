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
import type { HomeReview } from "./homepage/homepage.server";

const suppliedReviews: HomeReview[] = [
  { id: "provided-ali", product_id: null, rating: 5, display_name: "Ali", title: null, body: "Bhai product bilkul waisi hi nikli jaisi pictures mein dikhayi gayi thi. Quality bohot zabardast hai aur delivery bhi time pe mil gayi. Price ke hisaab se best cheez hai, zaroor recommend karunga!", published_at: null, verifiedPurchase: true },
  { id: "provided-ahsan", product_id: null, rating: 5, display_name: "Ahsan Khan", title: null, body: "Mera pehla experience tha is store ke sath aur bohot acha raha. Packaging bohot safe thi aur item bilkul original aur high quality hai. Paisay wasool ho gaye, shukriya!", published_at: null, verifiedPurchase: true },
  { id: "provided-nazia", product_id: null, rating: 5, display_name: "Nazia", title: null, body: "Mujhe parcel aaj hi receive hua hai aur main bohot khush hoon. Finishing aur material dono bohat pyare hain. InshaAllah agli baar bhi yahin se shopping karungi.", published_at: null, verifiedPurchase: true },
  { id: "provided-nimra", product_id: null, rating: 4, display_name: "Nimra", title: null, body: "Cheez bohat achi hai aur use karne mein bhi kafi smooth hai. Bas delivery mein ek din thora late ho gaya warna 5 stars hi deti. Overall bohot satisfied hoon.", published_at: null, verifiedPurchase: true },
  { id: "provided-zainab", product_id: null, rating: 5, display_name: "Zainab", title: null, body: "Bohat hi umda quality hai! Maine apni sister ke liye order kiya tha aur usay bohot pasand aaya. Customer service bhi kafi cooperative hai. Highly recommended!", published_at: null, verifiedPurchase: true },
];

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
  return <main className="homepage">
    <HomepageHero media={products.find(item => item.slug === "demo-solid-bottle")?.media} />
    <ShopByCategorySection categories={categories.categories.filter(item => !item.parentId).slice(0, 5)} total={categories.total} />
    <FeaturedProductsSection products={products} />
    <EditorialShoppingSection products={products} campaign={content.editorial} />
    <StoreBenefitsSection shippingSummary={policy.shippingSummary} returnsSummary={policy.returnsSummary} paymentSummary={content.paymentSummary} whatsappNumber={content.whatsappNumber} />
    <CustomerReviewsSection reviews={[...suppliedReviews, ...content.reviews]} products={products} />
    <FaqSection items={content.faqs} whatsappNumber={content.whatsappNumber} />
  </main>;
}
