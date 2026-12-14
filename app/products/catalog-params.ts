import type { CardData } from "../catalog.server";

export type CatalogSort = "featured" | "newest" | "price-asc" | "price-desc";
export type CatalogFilters = { categories: string[]; colors: string[]; minPrice?: number; maxPrice?: number; inStock: boolean; onSale: boolean; featuredOnly: boolean; q: string; sort: CatalogSort; page: number };
export type Facet = { id: string; label: string; count: number; swatch?: string };
export type CatalogResult = { items: CardData[]; total: number; page: number; hasNext: boolean; categories: Facet[]; colors: Facet[]; priceBounds: { min: number; max: number }; currency: string };

const sorts = new Set<CatalogSort>(["featured", "newest", "price-asc", "price-desc"]);
const pricePattern = /^(?:0|[1-9]\d{0,5})(?:\.\d{1,2})?$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function price(value: string | null) { if (!value) return undefined; if (!pricePattern.test(value)) throw new Error("Enter a valid price with up to two decimal places."); const [whole, fraction = ""] = value.split("."); return Number(whole) * 100 + Number(fraction.padEnd(2, "0")); }
export function parseCatalogFilters(params: URLSearchParams): CatalogFilters {
  const categories = [...new Set(params.getAll("category").flatMap(value => value.split(",")).filter(Boolean))].sort();
  const colors = [...new Set(params.getAll("color").flatMap(value => value.split(",")).filter(Boolean))].sort();
  if (categories.length > 20 || colors.length > 20 || [...categories, ...colors].some(value => !slugPattern.test(value))) throw new Error("Invalid filter selection.");
  const minPrice = price(params.get("minPrice")); const maxPrice = price(params.get("maxPrice"));
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) throw new Error("Minimum price cannot exceed maximum price.");
  const requestedSort = params.get("sort");
  const requestedPage = params.get("page") ?? "1";
  if (!/^\d{1,4}$/.test(requestedPage) || Number(requestedPage) < 1) throw new Error("Invalid page number.");
  const q = (params.get("q") ?? "").trim().slice(0, 80);
  return { categories, colors, minPrice, maxPrice, inStock: params.get("availability") === "in-stock", onSale: params.get("offers") === "1", featuredOnly: params.get("featured") === "1", q, sort: requestedSort === "new" ? "newest" : requestedSort && sorts.has(requestedSort as CatalogSort) ? requestedSort as CatalogSort : "featured", page: Math.min(Number(requestedPage), 1000) };
}
export function filtersToParams(filters: CatalogFilters) { const p = new URLSearchParams(); for (const v of filters.categories) p.append("category", v); for (const v of filters.colors) p.append("color", v); if (filters.minPrice !== undefined) p.set("minPrice", (filters.minPrice / 100).toFixed(2)); if (filters.maxPrice !== undefined) p.set("maxPrice", (filters.maxPrice / 100).toFixed(2)); if (filters.inStock) p.set("availability", "in-stock"); if (filters.onSale) p.set("offers", "1"); if (filters.featuredOnly) p.set("featured", "1"); if (filters.q) p.set("q", filters.q); if (filters.sort !== "featured") p.set("sort", filters.sort); if (filters.page > 1) p.set("page", String(filters.page)); return p; }
