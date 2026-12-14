import { NextResponse } from "next/server";
import { queryCatalog } from "../../products/catalog-data";
import { parseCatalogFilters } from "../../products/catalog-params";

export async function GET(request: Request) {
  try { const result = await queryCatalog(parseCatalogFilters(new URL(request.url).searchParams)); return NextResponse.json(result); }
  catch (error) { return NextResponse.json({ message: error instanceof Error && /Invalid|price|page/.test(error.message) ? error.message : "Couldn’t load products. Please try again." }, { status: 400 }); }
}
