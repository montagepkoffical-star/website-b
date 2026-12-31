import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ message: "Catalog unavailable" }, { status: 503 });
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  const { variantId, quantity, existingQuantity, displayedPriceMinor } = body as { variantId?: unknown; quantity?: unknown; existingQuantity?: unknown; displayedPriceMinor?: unknown };
  if (typeof variantId !== "string" || !/^[0-9a-f-]{36}$/i.test(variantId) || !Number.isInteger(quantity) || Number(quantity) < 1 || !Number.isInteger(existingQuantity) || Number(existingQuantity) < 0 || !Number.isInteger(displayedPriceMinor))
    return NextResponse.json({ message: "Invalid selection or quantity" }, { status: 400 });
  const endpoint = new URL(`${url}/rest/v1/product_variants`);
  endpoint.searchParams.set("id", `eq.${variantId}`);
  endpoint.searchParams.set("select", "id,product_id,price_minor,stock_quantity,availability_status,is_active,products!inner(id,status,published_at,currency)");
  const response = await fetch(endpoint, { headers: { apikey: key }, cache: "no-store" });
  if (!response.ok) return NextResponse.json({ message: "Could not validate current stock" }, { status: 503 });
  const rows = await response.json() as {
    id: string; price_minor: number; stock_quantity: number | null; availability_status: string; is_active: boolean;
    products?: { id: string; status: string; published_at: string | null; currency: string };
  }[];
  const variant = rows[0];
  if (!variant || !variant.is_active || variant.products?.status !== "active" || variant.availability_status !== "available" || variant.stock_quantity === null)
    return NextResponse.json({ code: "unavailable", message: "This selection is currently unavailable." }, { status: 409 });
  if (variant.stock_quantity <= 0)
    return NextResponse.json({ code: "sold-out", message: "This selection is sold out." }, { status: 409 });
  if (Number(quantity) + Number(existingQuantity) > variant.stock_quantity)
    return NextResponse.json({ code: "quantity-limit", message: "Maximum available quantity reached." }, { status: 409 });
  if (variant.price_minor !== displayedPriceMinor) return NextResponse.json({ code: "price-changed", message: "The price changed. Refresh the page and review the current price before adding." }, { status: 409 });
  return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
