import { NextResponse } from "next/server";
import { catalogConfigured } from "../../../catalog.server";
import { quantityQuote, STORE_QUANTITY_BREAKS } from "../../../quantity-break/pricing";
import { quoteOffers } from "../../../../lib/offers";

type Variant = {
  id: string; product_id: string; sku: string; title: string | null; subtitle: string | null;
  pack_size: number | null; pack_unit: string | null; price_minor: number; stock_quantity: number | null;
  availability_status: string; is_active: boolean; shipping_profile_id: string | null;
  products: { id: string; name: string; slug: string; currency: string; status: string; shipping_profile_id: string | null };
};
type Media = {
  product_id: string; variant_id: string | null; media_type: string;
  storage_bucket: string | null; storage_path: string | null; external_url: string | null;
  alt_text: string | null; width: number | null; height: number | null; is_primary: boolean; sort_order: number;
};
type ShippingProfile = {
  id: string; code: string | null; name: string; public_summary: string | null;
  is_free_delivery: boolean; flat_fee_minor: number; is_active: boolean;
};
type InputLine = { variantId: string; quantity: number };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const lines = (body as { lines?: unknown } | null)?.lines;
  const codes = (body as { codes?: unknown } | null)?.codes ?? [];
  if (!Array.isArray(codes) || codes.length > 2 || codes.some(code => typeof code !== "string" || code.length > 32))
    return NextResponse.json({ message: "Invalid coupon.", errorType: "coupon" }, { status: 400 });
  if (!Array.isArray(lines) || lines.length > 50 || lines.some(line => !line || typeof line !== "object" || !uuid.test(line.variantId) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 999) || new Set(lines.map(line => line.variantId)).size !== lines.length)
    return NextResponse.json({ message: "Invalid cart" }, { status: 400 });
  if (!lines.length) return NextResponse.json({ lines: [], subtotalMinor: 0, discountMinor: 0, shippingMinor: 0, freeDelivery: false, totalMinor: 0, currency: null }, { headers: { "cache-control": "no-store" } });
  if (!catalogConfigured()) return NextResponse.json({ message: "Catalog unavailable" }, { status: 503 });
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const endpoint = new URL(`${url}/rest/v1/product_variants`);
  endpoint.searchParams.set("id", `in.(${(lines as InputLine[]).map(line => line.variantId).join(",")})`);
  endpoint.searchParams.set("select", "id,product_id,sku,title,subtitle,pack_size,pack_unit,price_minor,stock_quantity,availability_status,is_active,shipping_profile_id,products!inner(id,name,slug,currency,status,shipping_profile_id)");
  const response = await fetch(endpoint, { headers: { apikey: key }, cache: "no-store" });
  if (!response.ok) return NextResponse.json({ message: "Could not load current prices" }, { status: 503 });
  const rows = await response.json() as Variant[];
  const productIds = [...new Set(rows.map(row => row.products.id))];
  const profileIds = [...new Set(rows.flatMap(row => [row.shipping_profile_id, row.products.shipping_profile_id]).filter((id): id is string => Boolean(id)))];

  const [mediaResponse, profileResponse] = await Promise.all([
    productIds.length ? (() => {
      const mediaEndpoint = new URL(`${url}/rest/v1/product_media`);
      mediaEndpoint.searchParams.set("product_id", `in.(${productIds.join(",")})`);
      mediaEndpoint.searchParams.set("select", "product_id,variant_id,media_type,storage_bucket,storage_path,external_url,alt_text,width,height,is_primary,sort_order");
      mediaEndpoint.searchParams.set("order", "is_primary.desc,sort_order.asc");
      return fetch(mediaEndpoint, { headers: { apikey: key }, cache: "no-store" });
    })() : Promise.resolve(null),
    profileIds.length ? (() => {
      const spEndpoint = new URL(`${url}/rest/v1/shipping_profiles`);
      spEndpoint.searchParams.set("id", `in.(${profileIds.join(",")})`);
      spEndpoint.searchParams.set("select", "id,code,name,public_summary,is_free_delivery,flat_fee_minor,is_active");
      return fetch(spEndpoint, { headers: { apikey: key }, cache: "no-store" });
    })() : Promise.resolve(null),
  ]);

  if (profileResponse && !profileResponse.ok) {
    return NextResponse.json({ message: "Could not load shipping rules" }, { status: 503 });
  }
  const media: Media[] = mediaResponse && mediaResponse.ok ? await mediaResponse.json() as Media[] : [];
  const shippingProfiles: ShippingProfile[] = profileResponse ? await profileResponse.json() as ShippingProfile[] : [];
  const profileMap = new Map(shippingProfiles.filter(sp => sp.is_active).map(sp => [sp.id, sp]));

  let shippingMinor = 0;
  const result = (lines as InputLine[]).map(line => {
    const row = rows.find(item => item.id === line.variantId);
    const basePriceMinor = row?.price_minor ?? 0;
    const quoted = row ? quantityQuote(basePriceMinor, line.quantity, STORE_QUANTITY_BREAKS, row.products.currency) : null;
    const next = STORE_QUANTITY_BREAKS.find(tier => tier.minimum > line.quantity && tier.minimum <= (row?.stock_quantity ?? 0));
    const eligibleMedia = media.filter(item => item.product_id === row?.products.id && item.media_type === "image" && item.width && item.height && ((item.storage_bucket === "product-media" && item.storage_path) || item.external_url));
    const productMedia = eligibleMedia.find(item => item.variant_id === line.variantId) ?? eligibleMedia.find(item => item.variant_id === null);
    const image = productMedia ? { src: productMedia.external_url || `${url}/storage/v1/object/public/${productMedia.storage_bucket}/${productMedia.storage_path}`, alt: productMedia.alt_text || row?.products.name || "", width: productMedia.width!, height: productMedia.height! } : null;
    const profileId = row?.shipping_profile_id ?? row?.products.shipping_profile_id ?? null;
    const profile = profileId ? profileMap.get(profileId) : undefined;
    const lineFreeDelivery = profile ? Boolean(profile.is_active && profile.is_free_delivery && profile.flat_fee_minor === 0) : false;
    if (profile && profile.is_active && !profile.is_free_delivery && profile.flat_fee_minor > 0) {
      shippingMinor = Math.max(shippingMinor, profile.flat_fee_minor);
    }
    const packSize = row?.pack_size ?? null;
    return {
      productId: row?.products.id ?? "",
      variantId: line.variantId,
      sku: row?.sku ?? "",
      quantity: line.quantity,
      name: row?.products.name ?? "Unavailable item",
      slug: row?.products.slug ?? "",
      variant: row?.title || "",
      variantSubtitle: row?.subtitle ?? null,
      packSize,
      packUnit: row?.pack_unit ?? null,
      totalUnits: packSize !== null ? packSize * line.quantity : null,
      freeDelivery: lineFreeDelivery,
      currency: row?.products.currency ?? "",
      priceMinor: quoted?.unitMinor ?? basePriceMinor,
      basePriceMinor,
      lineTotalMinor: quoted?.totalMinor ?? basePriceMinor * line.quantity,
      discountMinor: quoted?.savingsMinor ?? 0,
      discountPercent: quoted?.tier.percentOff ?? 0,
      nextTier: next ? { additional: next.minimum - line.quantity, percentOff: next.percentOff } : null,
      image,
      stock: row?.stock_quantity ?? 0,
      available: !!row && row.is_active && row.products.status === "active" && row.availability_status === "available" && row.stock_quantity !== null && row.stock_quantity >= line.quantity,
    };
  });
  const currencies = new Set(result.map(line => line.currency));
  const subtotalMinor = result.reduce((sum, line) => sum + line.basePriceMinor * line.quantity, 0);
  const discountMinor = result.reduce((sum, line) => sum + line.discountMinor, 0);
  const freeDelivery = result.length > 0 && shippingMinor === 0 && result.every(line => line.freeDelivery);
  const offers = await quoteOffers(subtotalMinor - discountMinor, codes as string[]);
  if (offers.error) return NextResponse.json({ message: offers.error, errorType: "coupon" }, { status: 400, headers: { "cache-control": "no-store" } });
  return NextResponse.json({
    lines: result,
    subtotalMinor,
    discountMinor,
    shippingMinor,
    freeDelivery,
    couponDiscountMinor: subtotalMinor - discountMinor - offers.totalMinor,
    appliedCoupons: offers.appliedCoupons,
    totalMinor: offers.totalMinor + shippingMinor,
    currency: currencies.size === 1 ? result[0].currency : null,
  }, { headers: { "cache-control": "no-store" } });
}
