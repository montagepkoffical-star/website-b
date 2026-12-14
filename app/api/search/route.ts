import { NextRequest, NextResponse } from "next/server";
import { catalogConfigured, getFilteredCatalogProducts } from "../../catalog.server";

export async function GET(request: NextRequest) {
  if (!catalogConfigured()) return NextResponse.json({ message: "Catalog unavailable" }, { status: 503 });
  const query = request.nextUrl.searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (!query) return NextResponse.json({ results: [] });
  try {
    const results = (await getFilteredCatalogProducts(query, "")).slice(0, 5).map(item => ({ id: item.id, slug: item.slug, name: item.name, attribute: item.attribute, currency: item.currency, priceMinor: item.priceMinor, media: item.media }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ message: "Search is temporarily unavailable" }, { status: 503 });
  }
}
