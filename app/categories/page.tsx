import type { Metadata } from "next";
import { catalogConfigured, getCategoryDirectory } from "../catalog.server";
import { CategoryDirectory } from "./CategoryViews";
import "./categories.css";

export const metadata: Metadata = { title: "All categories", description: "Explore the collections in our catalog." };
export default async function CategoriesPage() {
  if (!catalogConfigured()) return <main className="unavailable-page"><h1>Local catalog unavailable</h1><p>Configure the local catalog to browse categories.</p></main>;
  const data = await getCategoryDirectory();
  return <CategoryDirectory {...data} />;
}
