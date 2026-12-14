import { catalogConfigured, getFilteredCatalogProducts } from "../catalog.server";
import { ProductCard } from "../RecommendedProducts";

export const instant = false;
export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; offers?: string; sort?: string; featured?: string }> }) {
  if (!catalogConfigured()) return <main className="unavailable-page"><h1>Local catalog unavailable</h1></main>;
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : "";
  const category = typeof params.category === "string" ? params.category : "";
  const products = await getFilteredCatalogProducts(query, category, { offers: params.offers === "1", newest: params.sort === "new", featured: params.featured === "1" });
  return <main className="recommendations"><div className="recommend-heading-row"><div><h1>{query ? `Results for “${query.slice(0, 80)}”` : "Products"}</h1><p>{category ? `Category: ${category.replaceAll("-", " ")}` : "Available products in the local catalog."}</p></div></div>{products.length ? <div className="recommend-rail catalog-grid">{products.map(item => <ProductCard key={item.id} item={item} />)}</div> : <p>No matching products found.</p>}</main>;
}
