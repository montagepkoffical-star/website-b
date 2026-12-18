import type { Metadata } from "next";
import Link from "next/link";
import { queryCatalog } from "./catalog-data";
import { parseCatalogFilters } from "./catalog-params";
import type { CatalogFilters, CatalogResult } from "./catalog-params";
import CatalogClient from "./CatalogClient";
import "./products.css";

export const metadata: Metadata = { title: "All products | MONTAGEPK", description: "Explore the complete MONTAGEPK collection." };
export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const input = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(key, item);
  let filters: CatalogFilters | undefined; let result: CatalogResult | undefined; let failure: string | undefined;
  try { filters = parseCatalogFilters(params); result = await queryCatalog(filters); }
  catch (error) { failure = error instanceof Error && /Invalid|price|page/.test(error.message) ? error.message : "Check the catalog connection and try again."; }
  if (!filters || !result) return <main className="catalog-page catalog-failure"><h1>Couldn’t load products.</h1><p>{failure}</p><Link href="/products">Try again</Link></main>;
  return <CatalogClient key={params.toString()} initial={result} filters={filters} />;
}
