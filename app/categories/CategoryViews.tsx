import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import type { CategoryView } from "../catalog.server";
import ProductOpeningLink from "../ProductOpeningLink";

function CategoryMedia({ category }: { category: CategoryView }) {
  return category.media ? <Image className="category-photo" src={category.media.src} alt="" fill sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 40vw" /> : <span className="category-media-fallback" aria-hidden="true" />;
}
function Count({ count }: { count: number }) { return <span className="category-count">{count} {count === 1 ? "product" : "products"}</span>; }
export function ShopAllLink({ children = "Shop all products" }: { children?: React.ReactNode }) {
  return <Link className="category-shop-all" href="/products">{children}<ArrowUpRight aria-hidden="true" /></Link>;
}
function BentoCard({ category, variant }: { category: CategoryView; variant: string }) {
  return <ProductOpeningLink className={`category-bento-card ${variant}`} href={category.href} openingLabel="Opening category…">
    <CategoryMedia category={category} />
    <span className="category-bento-copy"><strong>{category.name}</strong>{category.description && <span className="category-description">{category.description}</span>}<Count count={category.count} /></span>
    <span className="category-arrow" aria-hidden="true"><ArrowUpRight /></span>
  </ProductOpeningLink>;
}
function ExploreCard({ total }: { total: number }) {
  return <ProductOpeningLink className="category-explore" href="/products" openingLabel="Opening products…"><span className="category-eyebrow">The complete collection</span><strong>Explore everything.</strong><span>All your everyday essentials, in one place.</span><b>Shop all {total} products</b><span className="category-arrow" aria-hidden="true"><ArrowUpRight /></span></ProductOpeningLink>;
}
export function CategoryDirectory({ categories, total }: { categories: CategoryView[]; total: number }) {
  const [first, ...rest] = categories;
  return <main className="category-page">
    <nav className="category-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><ChevronRight aria-hidden="true" /><span aria-current="page">All Categories</span></nav>
    <div className="category-intro"><div><span className="category-eyebrow">The collection</span><h1>All categories.</h1><p>Discover thoughtful finds for every part of your everyday life.</p></div><div className="category-intro-actions"><span>{categories.length} categories · {total} products</span><ShopAllLink /></div></div>
    {first ? <div className="category-bento-grid">
      <BentoCard category={first} variant="category-featured" />
      {rest.map((category, index) => <BentoCard key={category.id} category={category} variant={index === 0 || index === 3 ? "category-wide" : "category-compact"} />)}
      {categories.length === 5 && <ExploreCard total={total} />}
    </div> : <div className="category-empty"><h2>No categories yet</h2><p>Browse the full catalog for available products.</p>{total > 0 && <ShopAllLink />}</div>}
  </main>;
}
export function ShopByCategorySection({ categories, total, heading = "Shop by category.", description = "Thoughtfully selected for every part of your day." }: { categories: CategoryView[]; total: number; heading?: string; description?: string }) {
  if (!categories.length) return null;
  return <section className="category-section" aria-labelledby="shop-by-category"><div className="category-section-intro"><div><h2 id="shop-by-category">{heading}</h2><p>{description}</p></div><ShopAllLink /></div><div className="category-compact-grid">{categories.map(category => <ProductOpeningLink className="category-compact-card" href={category.href} key={category.id} openingLabel="Opening category…"><span className="category-compact-media"><CategoryMedia category={category} /></span><span className="category-compact-label"><span><strong>{category.name}</strong><Count count={category.count} /></span><span className="category-arrow" aria-hidden="true"><ArrowUpRight /></span></span></ProductOpeningLink>)}{categories.length % 2 === 1 && <ProductOpeningLink className="category-compact-explore" href="/products" openingLabel="Opening products…"><span>Explore everything.</span><span>Shop all {total} products <ArrowUpRight aria-hidden="true" /></span></ProductOpeningLink>}</div><div className="category-section-bottom"><ShopAllLink /></div></section>;
}
