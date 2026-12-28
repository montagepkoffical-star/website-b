import "server-only";
import { sanitizeWhatsappUrl } from "./product-hero/utils";
import type { ProductHeroData } from "./product-hero/types";
import { STORE_QUANTITY_BREAKS } from "./quantity-break/pricing";

type ProductRow = { id: string; slug: string; name: string; short_description: string | null; description?: string | null; card_attribute: string | null; brand?: string | null; extra_details?: unknown; currency: string; created_at?: string; published_at?: string | null; is_featured?: boolean };
type VariantRow = { id: string; product_id: string; sku: string; price_minor: number; compare_at_price_minor: number | null; stock_quantity: number | null; availability_status: string; is_default: boolean; is_active: boolean };
type MediaRow = { id: string; product_id: string; media_type: "image" | "video"; storage_bucket: string | null; storage_path: string | null; external_url: string | null; alt_text: string | null; width: number | null; height: number | null; sort_order: number; is_primary: boolean };
type OptionRow = { id: string; product_id: string; name: string; key: string; display_type: string; sort_order: number };
type ValueRow = { id: string; option_id: string; label: string; swatch_hex: string | null; sort_order: number };
type VariantValueRow = { variant_id: string; option_id: string; value_id: string };
export type CardData = { id: string; slug: string; name: string; attribute?: string; category?: string; currency: string; priceMinor: number; compareAtMinor?: number; media?: { src: string; alt: string; width: number; height: number }; swatches?: { label: string; hex: string }[]; action: "quick" | "options"; variantId?: string; stock?: number | null; createdAt?: string; publishedAt?: string | null; featured?: boolean };
export type NavigationData = { brand: string; categories: { id: string; slug: string; name: string }[]; features: { title: string; href: string; media: NonNullable<CardData["media"]> }[]; products: CardData[]; hasFeatured: boolean; announcement?: { id: string; message: string; destination?: string; dismissible: boolean }; whatsappNumber?: string; whatsappUrl?: string };
export type CategoryView = { id: string; slug: string; name: string; description: string | null; parentId: string | null; count: number; media?: CardData["media"]; href: string };

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;
export function catalogConfigured() {
  if (!url || !key) return false;
  try {
    const endpoint = new URL(url);
    return endpoint.protocol === "https:" || (endpoint.protocol === "http:" && endpoint.hostname === "127.0.0.1");
  } catch { return false; }
}
export function catalogMediaUrl(media: Pick<MediaRow, "storage_bucket" | "storage_path" | "external_url">) {
  if (media.external_url) return media.external_url;
  return `${url}/storage/v1/object/public/${media.storage_bucket}/${media.storage_path}`;
}
async function read<T>(table: string, query: Record<string, string>): Promise<T[]> {
  if (!catalogConfigured()) throw new Error("Catalog is not configured");
  const endpoint = new URL(`${url}/rest/v1/${table}`);
  Object.entries(query).forEach(([field, value]) => endpoint.searchParams.set(field, value));
  const response = await fetch(endpoint, { headers: { apikey: key! }, cache: "no-store" });
  if (!response.ok) throw new Error(`Catalog read failed: ${table} ${response.status}`);
  return response.json() as Promise<T[]>;
}
function mediaFor(productId: string, media: MediaRow[]) {
  const item = media.filter(row => row.product_id === productId && row.media_type === "image" && row.width && row.height && ((row.storage_bucket === "product-media" && row.storage_path) || row.external_url)).sort((a,b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)[0];
  if (!item) return undefined;
  const src = catalogMediaUrl(item);
  return { src, alt: item.alt_text || "Product image", width: item.width!, height: item.height! };
}
export async function getPublishedProduct(slug: string): Promise<{ hero: ProductHeroData; id: string } | null> {
  const rows = await read<ProductRow>("products", { slug: `eq.${slug}`, select: "id,slug,name,short_description,description,card_attribute,brand,extra_details,currency", limit: "1" });
  const product = rows[0];
  if (!product) return null;
  const [variants, media, options] = await Promise.all([
    read<VariantRow>("product_variants", { product_id: `eq.${product.id}`, select: "id,product_id,sku,price_minor,compare_at_price_minor,stock_quantity,availability_status,is_default,is_active", order: "sort_order.asc" }),
    read<MediaRow>("product_media", { product_id: `eq.${product.id}`, select: "id,product_id,media_type,storage_bucket,storage_path,external_url,alt_text,width,height,sort_order,is_primary", order: "sort_order.asc" }),
    read<OptionRow>("product_options", { product_id: `eq.${product.id}`, select: "id,product_id,name,key,display_type,sort_order", order: "sort_order.asc" }),
  ]);
  const optionIds = options.map(o => o.id);
  const [values, mappings] = optionIds.length ? await Promise.all([
    read<ValueRow>("product_option_values", { option_id: `in.(${optionIds.join(",")})`, select: "id,option_id,label,swatch_hex,sort_order", order: "sort_order.asc" }),
    read<VariantValueRow>("variant_option_values", { product_id: `eq.${product.id}`, select: "variant_id,option_id,value_id" }),
  ]) : [[], []] as [ValueRow[], VariantValueRow[]];
  const firstImage = media
    .filter(m => m.media_type === "image" && ((m.storage_bucket === "product-media" && m.storage_path) || m.external_url))
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)[0];
  const videoPoster = firstImage ? catalogMediaUrl(firstImage) : undefined;
  const extraDetails = Array.isArray(product.extra_details)
    ? product.extra_details
        .filter((entry): entry is { label?: unknown; value?: unknown } => Boolean(entry && typeof entry === "object"))
        .map(entry => ({ label: String(entry.label ?? "").trim(), value: String(entry.value ?? "").trim() }))
        .filter(entry => entry.label || entry.value)
    : undefined;
  const hero: ProductHeroData = {
    id: product.id, name: product.name, currency: product.currency, description: product.description ?? product.short_description ?? undefined,
    brand: product.brand ?? undefined,
    extraDetails: extraDetails?.length ? extraDetails : undefined,
    quantityBreaks: STORE_QUANTITY_BREAKS,
    breadcrumbs: [{ label: product.name }],
    options: options.map(option => ({ id: option.id, label: option.name, values: values.filter(value => value.option_id === option.id).map(value => ({ id: value.id, label: value.label, swatch: value.swatch_hex ?? undefined })) })),
    variants: variants.filter(v => v.is_active).map(v => ({ id: v.id, sku: v.sku, choices: Object.fromEntries(mappings.filter(map => map.variant_id === v.id).map(map => [map.option_id,map.value_id])), priceMinor: v.price_minor, compareAtMinor: v.compare_at_price_minor ?? undefined, stock: v.availability_status === "available" ? v.stock_quantity : 0, mediaIds: [] })),
    media: media.filter(m => m.width && m.height && ((m.storage_bucket === "product-media" && m.storage_path) || m.external_url)).sort((a,b) => Number(b.media_type === "video") - Number(a.media_type === "video") || Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order).map(m => ({
      id: m.id, src: catalogMediaUrl(m),
      alt: m.alt_text || product.name, width: m.width!, height: m.height!, mediaType: m.media_type,
      poster: m.media_type === "video" ? videoPoster : undefined,
    })),
  };
  return { hero, id: product.id };
}
export async function getRecommendedProducts(sourceId: string, currency: string, limit = 8): Promise<CardData[]> {
  const [relations, sourceCategories] = await Promise.all([
    read<{ related_product_id: string; priority: number }>("product_relations", { product_id: `eq.${sourceId}`, relation_type: "eq.alternative", select: "related_product_id,priority", order: "priority.asc,related_product_id.asc" }),
    read<{ category_id: string }>("product_categories", { product_id: `eq.${sourceId}`, select: "category_id" }),
  ]);
  const categoryIds = sourceCategories.map(row => row.category_id);
  const categoryRows = categoryIds.length ? await read<{ product_id: string }>("product_categories", { category_id: `in.(${categoryIds.join(",")})`, select: "product_id" }) : [];
  const manualIds = relations.map(row => row.related_product_id);
  const candidateIds = [...new Set([...manualIds, ...categoryRows.map(row => row.product_id)])].filter(id => id !== sourceId);
  if (!candidateIds.length) return [];
  const inFilter = `in.(${candidateIds.join(",")})`;
  const [products, variants, media, options] = await Promise.all([
    read<ProductRow>("products", { id: inFilter, currency: `eq.${currency}`, recommendation_enabled: "eq.true", select: "id,slug,name,short_description,card_attribute,currency" }),
    read<VariantRow>("product_variants", { product_id: inFilter, select: "id,product_id,sku,price_minor,compare_at_price_minor,stock_quantity,availability_status,is_default,is_active" }),
    read<MediaRow>("product_media", { product_id: inFilter, select: "id,product_id,media_type,storage_bucket,storage_path,external_url,alt_text,width,height,sort_order,is_primary", order: "sort_order.asc" }),
    read<{ product_id: string }>("product_options", { product_id: inFilter, select: "product_id" }),
  ]);
  const order = new Map(candidateIds.map((id, index) => [id, index]));
  return products.flatMap(product => {
    const eligible = variants.filter(v => v.product_id === product.id && v.is_active).sort((a,b) => a.price_minor - b.price_minor);
    if (!eligible.length) return [];
    const variant = eligible[0];
    return [{ id: product.id, slug: product.slug, name: product.name, attribute: product.card_attribute ?? undefined,
      currency: product.currency, priceMinor: variant.price_minor, compareAtMinor: variant.compare_at_price_minor ?? undefined,
      media: mediaFor(product.id, media), action: options.some(o => o.product_id === product.id) ? "options" as const : "quick" as const,
      variantId: variant.id, stock: variant.availability_status === "available" ? variant.stock_quantity : 0 }];
  }).sort((a,b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity)).slice(0,limit);
}
export async function getCatalogProducts(limit = 30): Promise<CardData[]> {
  const products = await read<ProductRow>("products", { select: "id,slug,name,short_description,card_attribute,currency,created_at,published_at,is_featured", order: "name.asc", limit: String(limit) });
  if (!products.length) return [];
  const ids = products.map(p => p.id);
  const filter = `in.(${ids.join(",")})`;
  const [variants, media, options] = await Promise.all([
    read<VariantRow>("product_variants", { product_id: filter, select: "id,product_id,sku,price_minor,compare_at_price_minor,stock_quantity,availability_status,is_default,is_active" }),
    read<MediaRow>("product_media", { product_id: filter, select: "id,product_id,media_type,storage_bucket,storage_path,external_url,alt_text,width,height,sort_order,is_primary", order: "sort_order.asc" }),
    read<{ product_id: string }>("product_options", { product_id: filter, select: "product_id" }),
  ]);
  return products.flatMap(product => {
    const eligible = variants.filter(v => v.product_id === product.id && v.is_active).sort((a,b) => a.price_minor - b.price_minor);
    if (!eligible.length) return [];
    const variant = eligible[0];
    return [{ id: product.id, slug: product.slug, name: product.name, attribute: product.card_attribute ?? undefined,
      currency: product.currency, priceMinor: variant.price_minor, compareAtMinor: variant.compare_at_price_minor ?? undefined,
      media: mediaFor(product.id, media), action: options.some(o => o.product_id === product.id) ? "options" as const : "quick" as const,
      variantId: variant.id, stock: variant.availability_status === "available" ? variant.stock_quantity : 0, createdAt: product.created_at, publishedAt: product.published_at, featured: product.is_featured }];
  });
}
export async function getNavigationData(): Promise<NavigationData> {
  if (!catalogConfigured()) return { brand: "MONTAGEPK", categories: [], features: [], products: [], hasFeatured: false };
  const [categories, settings, cards, memberships, announcements] = await Promise.all([
    read<{ id: string; slug: string; name: string; parent_id: string | null }>("categories", { select: "id,slug,name,parent_id", order: "sort_order.asc,name.asc" }),
    read<{ key: string; value: unknown }>("store_settings", { key: "in.(storefront_name,whatsapp_number,whatsapp_url)", select: "key,value" }),
    getCatalogProducts(100),
    read<{ product_id: string; category_id: string }>("product_categories", { select: "product_id,category_id" }),
    read<{ id: string; message: string; destination: string | null; is_dismissible: boolean }>("announcements", { select: "id,message,destination,is_dismissible", order: "priority.desc,starts_at.desc", limit: "1" }).catch(() => []),
  ]);
  const configuredName = settings.find(item => item.key === "storefront_name")?.value;
  const brand = typeof configuredName === "string" && configuredName.trim() ? configuredName.trim() : "MONTAGEPK";
  const configuredPhone = settings.find(item => item.key === "whatsapp_number")?.value;
  const whatsappNumber = typeof configuredPhone === "string" && /^\d{8,15}$/.test(configuredPhone) ? configuredPhone : undefined;
  const configuredUrl = sanitizeWhatsappUrl(settings.find(item => item.key === "whatsapp_url")?.value);
  const whatsappUrl = configuredUrl ?? (whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hello, I need help with a product or order.")}` : undefined);
  const activeAnnouncement = announcements[0];
  const announcement = activeAnnouncement ? { id: activeAnnouncement.id, message: activeAnnouncement.message, destination: activeAnnouncement.destination ?? undefined, dismissible: activeAnnouncement.is_dismissible } : undefined;
  const topLevel = categories.filter(item => !item.parent_id).slice(0, 5);
  const featuredCategories = topLevel.filter(category => memberships.some(link => link.category_id === category.id)).slice(0, 2);
  const features = featuredCategories.flatMap(category => {
    const card = cards.find(item => item.media && memberships.some(link => link.category_id === category.id && link.product_id === item.id));
    return card?.media ? [{ title: category.name, href: `/products?category=${encodeURIComponent(category.slug)}`, media: card.media }] : [];
  });
  return { brand, categories: topLevel, features, products: cards, hasFeatured: cards.some(item => item.featured), announcement, whatsappNumber, whatsappUrl };
}
export async function getCategoryDirectory(): Promise<{ categories: CategoryView[]; total: number }> {
  const [rows, memberships, products] = await Promise.all([
    read<{ id: string; slug: string; name: string; description: string | null; parent_id: string | null }>("categories", { select: "id,slug,name,description,parent_id", order: "sort_order.asc,name.asc" }),
    read<{ category_id: string; product_id: string }>("product_categories", { select: "category_id,product_id" }),
    getCatalogProducts(1000),
  ]);
  const byId = new Map(products.map(product => [product.id, product]));
  const categories = rows.map(row => {
    const ids = new Set([row.id, ...rows.filter(child => child.parent_id === row.id).map(child => child.id)]);
    const related = [...new Set(memberships.filter(link => ids.has(link.category_id)).map(link => link.product_id))].flatMap(id => byId.get(id) ?? []);
    return { id: row.id, slug: row.slug, name: row.name, description: row.description, parentId: row.parent_id, count: related.length, media: related.find(product => product.media)?.media, href: `/products?category=${encodeURIComponent(row.slug)}` };
  }).filter(category => category.count > 0);
  return { categories, total: products.length };
}
export async function getFilteredCatalogProducts(query: string, categorySlug: string, options?: { offers?: boolean; newest?: boolean; featured?: boolean }): Promise<CardData[]> {
  const needle = query.trim().toLocaleLowerCase().slice(0, 80);
  const searchable = needle.replace(/[^\p{L}\p{N}\s-]/gu, "").trim();
  if (needle && !searchable) return [];
  const term = searchable.split(/\s+/)[0];
  const [cards, nameMatches, skuMatches] = await Promise.all([
    getCatalogProducts(100),
    term ? read<{ id: string }>("products", { or: `(name.ilike.*${term}*,card_attribute.ilike.*${term}*,short_description.ilike.*${term}*)`, select: "id", limit: "100" }) : Promise.resolve([]),
    term ? read<{ product_id: string }>("product_variants", { sku: `ilike.*${term}*`, select: "product_id", limit: "100" }) : Promise.resolve([]),
  ]);
  const matchedIds = new Set([...nameMatches.map(item => item.id), ...skuMatches.map(item => item.product_id)]);
  let filtered = needle ? cards.filter(card => matchedIds.has(card.id) && (`${card.name} ${card.attribute ?? ""}`.toLocaleLowerCase().includes(needle) || skuMatches.some(item => item.product_id === card.id))) : cards;
  if (categorySlug) {
    const categories = await read<{ id: string; slug: string; parent_id: string | null }>("categories", { select: "id,slug,parent_id" });
    const selected = categories.find(item => item.slug === categorySlug);
    if (!selected) return [];
    const ids = [selected.id, ...categories.filter(item => item.parent_id === selected.id).map(item => item.id)];
    const related = await read<{ product_id: string }>("product_categories", { category_id: `in.(${ids.join(",")})`, select: "product_id" });
    const allowed = new Set(related.map(item => item.product_id));
    filtered = filtered.filter(card => allowed.has(card.id));
  }
  if (options?.offers) filtered = filtered.filter(card => card.compareAtMinor !== undefined && card.compareAtMinor > card.priceMinor);
  if (options?.featured) filtered = filtered.filter(card => card.featured);
  if (options?.newest) filtered.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return filtered;
}
