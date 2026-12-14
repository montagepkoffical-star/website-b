import { getPublishedProduct } from "../../../catalog.server";
import { NextResponse } from "next/server";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const result = await getPublishedProduct(slug);
    if (!result) return NextResponse.json({ message: "Product unavailable" }, { status: 404 });
    return NextResponse.json(result.hero);
  } catch { return NextResponse.json({ message: "Options unavailable" }, { status: 503 }); }
}
