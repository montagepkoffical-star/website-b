import { NextResponse } from "next/server";
import { catalogConfigured } from "../../../catalog.server";
import { demoBreaksForSlug } from "../../../quantity-break/demo.server";
import { quantityQuote, validBreaks } from "../../../quantity-break/pricing";

type Variant = { id: string; sku: string; title: string | null; price_minor: number; stock_quantity: number | null; availability_status: string; is_active: boolean; products: { id: string; name: string; slug: string; currency: string; status: string } };
type Media = { product_id: string; variant_id: string | null; storage_bucket: string | null; storage_path: string | null; external_url: string | null; alt_text: string | null; width: number | null; height: number | null };
type InputLine = { variantId: string; quantity: number };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const lines = (body as { lines?: unknown } | null)?.lines;
  if (!Array.isArray(lines) || lines.length > 50 || lines.some(line => !line || typeof line !== "object" || !uuid.test(line.variantId) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 99) || new Set(lines.map(line => line.variantId)).size !== lines.length)
    return NextResponse.json({ message: "Invalid cart" }, { status: 400 });
  if (!lines.length) return NextResponse.json({ lines: [], subtotalMinor: 0, discountMinor: 0, totalMinor: 0, currency: null }, { headers: { "cache-control": "no-store" } });
  if (!catalogConfigured()) return NextResponse.json({ message: "Local catalog unavailable" }, { status: 503 });
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const endpoint = new URL(`${url}/rest/v1/product_variants`);
  endpoint.searchParams.set("id", `in.(${(lines as InputLine[]).map(line => line.variantId).join(",")})`);
  endpoint.searchParams.set("select", "id,sku,title,price_minor,stock_quantity,availability_status,is_active,products!inner(id,name,slug,currency,status)");
  const response = await fetch(endpoint, { headers: { apikey: key }, cache: "no-store" });
  if (!response.ok) return NextResponse.json({ message: "Could not load current prices" }, { status: 503 });
  const rows = await response.json() as Variant[];
  const productIds = [...new Set(rows.map(row => row.products.id))];
  let media: Media[] = [];
  if (productIds.length) {
    const mediaEndpoint = new URL(`${url}/rest/v1/product_media`);
    mediaEndpoint.searchParams.set("product_id", `in.(${productIds.join(",")})`);
    mediaEndpoint.searchParams.set("select", "product_id,variant_id,storage_bucket,storage_path,external_url,alt_text,width,height");
    mediaEndpoint.searchParams.set("order", "sort_order.asc");
    const mediaResponse = await fetch(mediaEndpoint, { headers: { apikey: key }, cache: "no-store" });
    if (mediaResponse.ok) media = await mediaResponse.json() as Media[];
  }
  const result = (lines as InputLine[]).map(line => {
    const row = rows.find(item => item.id === line.variantId);
    const basePriceMinor = row?.price_minor ?? 0;
    const breaks = row ? validBreaks(demoBreaksForSlug(row.products.slug)) : [];
    const quoted = row ? quantityQuote(basePriceMinor, line.quantity, breaks) : null;
    const eligibleMedia = media.filter(item => item.product_id === row?.products.id && item.width && item.height && ((item.storage_bucket === "product-media" && item.storage_path) || item.external_url));
    const productMedia = eligibleMedia.find(item => item.variant_id === line.variantId) ?? eligibleMedia.find(item => item.variant_id === null);
    const image = productMedia ? { src: productMedia.external_url || `${url}/storage/v1/object/public/${productMedia.storage_bucket}/${productMedia.storage_path}`, alt: productMedia.alt_text || row?.products.name || "", width: productMedia.width!, height: productMedia.height! } : null;
    const nextTier = breaks.find(tier => tier.minimum > line.quantity && row?.stock_quantity != null && tier.minimum <= row.stock_quantity);
    return { variantId: line.variantId, quantity: line.quantity, name: row?.products.name ?? "Unavailable item", slug: row?.products.slug ?? "", variant: row?.title || row?.sku || "", currency: row?.products.currency ?? "", priceMinor: quoted?.unitMinor ?? basePriceMinor, basePriceMinor, lineTotalMinor: quoted?.totalMinor ?? basePriceMinor * line.quantity, discountMinor: quoted?.savingsMinor ?? 0, discountPercent: quoted?.tier.percentOff ?? 0, nextTier: nextTier ? { additional: nextTier.minimum - line.quantity, percentOff: nextTier.percentOff } : null, image, stock: row?.stock_quantity ?? 0, available: !!row && row.is_active && row.products.status === "active" && row.availability_status === "available" && row.stock_quantity !== null && row.stock_quantity >= line.quantity };
  });
  const currencies = new Set(result.map(line => line.currency));
  const subtotalMinor = result.reduce((sum, line) => sum + line.basePriceMinor * line.quantity, 0);
  const discountMinor = result.reduce((sum, line) => sum + line.discountMinor, 0);
  return NextResponse.json({ lines: result, subtotalMinor, discountMinor, totalMinor: subtotalMinor - discountMinor, currency: currencies.size === 1 ? result[0].currency : null }, { headers: { "cache-control": "no-store" } });
}
