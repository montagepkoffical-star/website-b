import "server-only";
import { catalogMediaUrl, type CardData } from "../catalog.server";
import type { CatalogFilters, CatalogResult } from "./catalog-params";

const pageSize = 12;

type Product = { id: string; slug: string; name: string; short_description: string | null; card_attribute: string | null; currency: string; shipping_profile_id: string | null; created_at: string; published_at: string | null; is_featured: boolean };
type Variant = { id: string; product_id: string; price_minor: number; compare_at_price_minor: number | null; stock_quantity: number | null; availability_status: string; shipping_profile_id: string | null; is_active: boolean; is_default: boolean; sort_order: number };
type Media = { product_id: string; variant_id: string | null; media_type?: string; storage_bucket: string | null; storage_path: string | null; external_url: string | null; alt_text: string | null; width: number | null; height: number | null; is_published: boolean; sort_order: number; is_primary: boolean };
type Category = { id: string; slug: string; name: string; is_active: boolean; parent_id: string | null; sort_order: number };
type Membership = { product_id: string; category_id: string };
type Option = { id: string; product_id: string; key: string; name: string };
type Value = { id: string; option_id: string; value_key: string; label: string; swatch_hex: string | null };
type VariantValue = { variant_id: string; value_id: string };
type ShippingProfile = { id: string; code: string | null; name: string; public_summary: string | null; is_free_delivery: boolean; flat_fee_minor: number; is_active: boolean };

async function rows<T>(table: string, select: string, extra: Record<string, string> = {}): Promise<T[]> {
  const base = process.env.SUPABASE_URL; const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) throw new Error("Catalog is unavailable.");
  const source = new URL(base);
  if (source.protocol !== "https:" && !(source.protocol === "http:" && source.hostname === "127.0.0.1")) throw new Error("Catalog URL is invalid.");
  const out: T[] = []; let offset = 0;
  for (;;) {
    const endpoint = new URL(`${base}/rest/v1/${table}`); endpoint.searchParams.set("select", select); endpoint.searchParams.set("limit", "500"); endpoint.searchParams.set("offset", String(offset)); endpoint.searchParams.set("order", `${table === "product_categories" ? "product_id" : table === "variant_option_values" ? "variant_id" : "id"}.asc`);
    for (const [k, v] of Object.entries(extra)) endpoint.searchParams.set(k, v);
    const response = await fetch(endpoint, { headers: { apikey: key }, cache: "no-store" });
    if (!response.ok) throw new Error(`Catalog read failed for ${table}: ${response.status}`);
    const batch = await response.json() as T[]; out.push(...batch); if (batch.length < 500) break; offset += batch.length;
  }
  return out;
}

export async function queryCatalog(filters: CatalogFilters): Promise<CatalogResult> {
  const [products, variants, media, categories, memberships, options, values, mappings, shippingProfiles] = await Promise.all([
    rows<Product>("products", "id,slug,name,short_description,card_attribute,currency,shipping_profile_id,created_at,published_at,is_featured", { status: "eq.active" }),
    rows<Variant>("product_variants", "id,product_id,price_minor,compare_at_price_minor,stock_quantity,availability_status,shipping_profile_id,is_active,is_default,sort_order"),
    rows<Media>("product_media", "id,product_id,variant_id,media_type,storage_bucket,storage_path,external_url,alt_text,width,height,is_published,sort_order,is_primary", { is_published: "eq.true" }),
    rows<Category>("categories", "id,slug,name,is_active,parent_id,sort_order", { is_active: "eq.true" }),
    rows<Membership>("product_categories", "product_id,category_id"),
    rows<Option>("product_options", "id,product_id,key,name"),
    rows<Value>("product_option_values", "id,option_id,value_key,label,swatch_hex"),
    rows<VariantValue>("variant_option_values", "variant_id,value_id"),
    rows<ShippingProfile>("shipping_profiles", "id,code,name,public_summary,is_free_delivery,flat_fee_minor,is_active", { is_active: "eq.true" }),
  ]);
  const visible = products.filter(p => p.published_at && Date.parse(p.published_at) <= Date.now());
  const currency = visible[0]?.currency ?? "PKR";
  const activeCategories = categories.filter(c => c.is_active);
  const categoryIds = new Map(activeCategories.map(c => [c.slug, c.id]));
  const descendants = (id: string): string[] => [id, ...activeCategories.filter(c => c.parent_id === id).flatMap(c => descendants(c.id))];
  const categoryMap = new Map<string, Set<string>>();
  for (const m of memberships) { if (!categoryMap.has(m.product_id)) categoryMap.set(m.product_id, new Set()); categoryMap.get(m.product_id)!.add(m.category_id); }
  const variantValues = new Map<string, Set<string>>();
  for (const m of mappings) { if (!variantValues.has(m.variant_id)) variantValues.set(m.variant_id, new Set()); variantValues.get(m.variant_id)!.add(m.value_id); }
  const profileMap = new Map(shippingProfiles.filter(sp => sp.is_active).map(sp => [sp.id, sp]));
  const colorOptions = new Set(options.filter(o => o.key === "color").map(o => o.id));
  const colorValues = values.filter(v => colorOptions.has(v.option_id));
  const chosenColorIds = colorValues.filter(v => filters.colors.includes(v.value_key)).map(v => v.id);
  const match = (p: Product, f: CatalogFilters, ignore?: "category" | "color") => {
    if (p.currency !== currency) return [] as Variant[];
    if (f.featuredOnly && !p.is_featured) return [] as Variant[];
    if (f.q && !`${p.name} ${p.short_description ?? ""} ${p.card_attribute ?? ""}`.toLocaleLowerCase().includes(f.q.toLocaleLowerCase())) return [] as Variant[];
    if (ignore !== "category" && f.categories.length && !f.categories.some(slug => { const id = categoryIds.get(slug); return id && descendants(id).some(child => categoryMap.get(p.id)?.has(child)); })) return [] as Variant[];
    return variants.filter(v => v.product_id === p.id && v.is_active && (f.minPrice === undefined || v.price_minor >= f.minPrice) && (f.maxPrice === undefined || v.price_minor <= f.maxPrice) && (!f.inStock || v.availability_status === "available" && (v.stock_quantity ?? 0) > 0) && (!f.onSale || v.compare_at_price_minor !== null && v.compare_at_price_minor > v.price_minor) && (ignore === "color" || !f.colors.length || chosenColorIds.some(id => variantValues.get(v.id)?.has(id))));
  };
  const eligible = visible.flatMap(p => { if (filters.featuredOnly && !p.is_featured) return []; const matches = match(p, filters); if (!matches.length) return []; const chosen = [...matches].sort((a,b) => Number(b.is_default) - Number(a.is_default) || a.price_minor - b.price_minor || a.id.localeCompare(b.id))[0]; return [{ product: p, variant: chosen, matches }]; });
  eligible.sort((a,b) => { const p = a.product, q = b.product; let diff = 0; if (filters.sort === "price-asc") diff = a.variant.price_minor - b.variant.price_minor; else if (filters.sort === "price-desc") diff = b.variant.price_minor - a.variant.price_minor; else if (filters.sort === "newest") diff = (q.published_at ?? q.created_at).localeCompare(p.published_at ?? p.created_at); else diff = Number(q.is_featured) - Number(p.is_featured) || (q.published_at ?? q.created_at).localeCompare(p.published_at ?? p.created_at); return diff || p.id.localeCompare(q.id); });
  const start = (filters.page - 1) * pageSize;
  const items: CardData[] = eligible.slice(start, start + pageSize).map(({ product: p, variant: v }) => {
    const productImages = media.filter(m => m.product_id === p.id && m.media_type === "image" && m.width && m.height && (m.external_url || m.storage_bucket === "product-media" && m.storage_path));
    const preferredImages = productImages.filter(m => !m.variant_id || m.variant_id === v.id);
    const photo = (preferredImages.length ? preferredImages : productImages).sort((a,b) => Number(b.is_primary) - Number(a.is_primary) || Number(b.variant_id === v.id) - Number(a.variant_id === v.id) || a.sort_order - b.sort_order)[0];
    const activeVariants = variants.filter(x => x.product_id === p.id && x.is_active);
    const profileId = v.shipping_profile_id ?? p.shipping_profile_id ?? null;
    const profile = profileId ? profileMap.get(profileId) : undefined;
    return { id: p.id, slug: p.slug, name: p.name, attribute: p.card_attribute ?? p.short_description ?? undefined, category: activeCategories.find(c => categoryMap.get(p.id)?.has(c.id))?.name, currency: p.currency, priceMinor: v.price_minor, compareAtMinor: v.compare_at_price_minor ?? undefined, media: photo ? { src: catalogMediaUrl(photo), alt: photo.alt_text || p.name, width: photo.width!, height: photo.height! } : undefined, action: options.some(o => o.product_id === p.id) || activeVariants.length > 1 ? "options" : "quick", variantId: v.id, stock: v.availability_status === "available" ? v.stock_quantity : 0, freeDelivery: profile ? Boolean(profile.is_free_delivery && profile.flat_fee_minor === 0) : undefined, createdAt: p.created_at, featured: p.is_featured };
  });
  const categoryFacets = activeCategories.filter(c => !c.parent_id).map(c => ({ id: c.slug, label: c.name, count: visible.filter(p => descendants(c.id).some(id => categoryMap.get(p.id)?.has(id)) && match(p, { ...filters, categories: [] }, "category").length).length, order: c.sort_order })).filter(c => c.count || filters.categories.includes(c.id)).sort((a,b) => a.order - b.order || a.label.localeCompare(b.label));
  const colorFacets = colorValues.map(v => ({ id: v.value_key, label: v.label, swatch: v.swatch_hex ?? undefined, count: visible.filter(p => match(p, { ...filters, colors: [] }, "color").some(x => variantValues.get(x.id)?.has(v.id))).length })).filter(v => v.count || filters.colors.includes(v.id));
  const prices = visible.flatMap(p => match(p, { ...filters, minPrice: undefined, maxPrice: undefined }).map(v => v.price_minor));
  const min = prices.reduce((lowest, value) => Math.min(lowest, value), Infinity);
  const max = prices.reduce((highest, value) => Math.max(highest, value), 0);
  return { items, total: eligible.length, page: filters.page, hasNext: start + items.length < eligible.length, categories: categoryFacets, colors: [...new Map(colorFacets.map(v => [v.id, v])).values()], priceBounds: { min: Number.isFinite(min) ? min : 0, max }, currency };
}
