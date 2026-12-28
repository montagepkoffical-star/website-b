import "server-only";
import { catalogConfigured } from "../catalog.server";
import { sanitizeWhatsappUrl } from "../product-hero/utils";

export type HomeReview = { id: string; product_id: string | null; rating: number; display_name: string; title: string | null; body: string | null; published_at: string | null; sample?: boolean; verifiedPurchase?: boolean };
export type Faq = { id: string; question: string; answer: string };
export type EditorialCampaign = { id:string; heading:string; body:string; desktop_media_path:string; mobile_media_path:string; media_alt:string; categorySlug:string; links:{product_id:string;display_order:number;desktop_x:number|null;desktop_y:number|null;mobile_x:number|null;mobile_y:number|null}[] };
export type HomepageExtras = { reviews: HomeReview[]; faqs: Faq[]; editorial?:EditorialCampaign; whatsappNumber?: string; whatsappUrl?: string; paymentSummary?: string };

async function read<T>(table: string, query: Record<string,string>): Promise<T[]> {
  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!catalogConfigured() || !base || !key) return [];
  const endpoint = new URL(`${base}/rest/v1/${table}`);
  for (const [name,value] of Object.entries(query)) endpoint.searchParams.set(name,value);
  const response = await fetch(endpoint,{headers:{apikey:key},cache:"no-store"});
  if (!response.ok) throw new Error(`Homepage content unavailable: ${table} (${response.status})`);
  return response.json() as Promise<T[]>;
}

export async function getHomepageExtras(): Promise<HomepageExtras> {
  const [reviews, faqs, settings, campaigns] = await Promise.allSettled([
    read<HomeReview>("reviews", {select:"id,product_id,rating,display_name,title,body,published_at",moderation_status:"eq.approved",order:"published_at.desc,id.asc",limit:"12"}),
    read<Faq>("homepage_faqs", {select:"id,question,answer",is_published:"eq.true",show_on_homepage:"eq.true",order:"sort_order.asc,id.asc",limit:"12"}),
    read<{key:string;value:unknown}>("store_settings",{select:"key,value",key:"in.(whatsapp_number,whatsapp_url,payment_summary)"}),
    read<Omit<EditorialCampaign,"categorySlug"|"links"> & {category_id:string}>("homepage_editorial_campaigns",{select:"id,category_id,heading,body,desktop_media_path,mobile_media_path,media_alt",order:"sort_order.asc,id.asc",limit:"1"}),
  ]);
  const values = settings.status === "fulfilled" ? settings.value : [];
  const phone = values.find(row => row.key === "whatsapp_number")?.value;
  const whatsappNumber = typeof phone === "string" && /^\d{8,15}$/.test(phone) ? phone : undefined;
  const whatsappUrl = sanitizeWhatsappUrl(values.find(row => row.key === "whatsapp_url")?.value) ?? (whatsappNumber ? `https://wa.me/${whatsappNumber}` : undefined);
  const payment = values.find(row => row.key === "payment_summary")?.value;
  const campaign = campaigns.status === "fulfilled" ? campaigns.value[0] : undefined;
  const [links,category] = campaign ? await Promise.allSettled([
    read<EditorialCampaign["links"][number]>("homepage_editorial_products",{select:"product_id,display_order,desktop_x,desktop_y,mobile_x,mobile_y",campaign_id:`eq.${campaign.id}`,order:"display_order.asc",limit:"4"}),
    read<{slug:string}>("categories",{select:"slug",id:`eq.${campaign.category_id}`,limit:"1"}),
  ]) : [];
  const campaignLinks = links?.status === "fulfilled" ? links.value : [];
  const categorySlug = category?.status === "fulfilled" ? category.value[0]?.slug : undefined;
  return {
    reviews: reviews.status === "fulfilled" ? reviews.value.filter(row => !!row.body && row.published_at) : [],
    faqs: faqs.status === "fulfilled" ? faqs.value : [],
    editorial: campaign && categorySlug && campaignLinks.length ? {...campaign,categorySlug,links:campaignLinks} : undefined,
    whatsappNumber,
    whatsappUrl,
    paymentSummary: typeof payment === "string" && payment.trim() ? payment.slice(0,500) : undefined,
  };
}
