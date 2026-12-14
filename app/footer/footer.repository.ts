import "server-only";
import { catalogConfigured } from "../catalog.server";

export type FooterPublicData = { shippingSummary?: string; returnsSummary?: string };

const endpoint = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

async function readPublic<T>(table: string, query: Record<string, string>): Promise<T[]> {
  if (!catalogConfigured() || !endpoint || !publishableKey) return [];
  const url = new URL(`${endpoint}/rest/v1/${table}`);
  Object.entries(query).forEach(([name, value]) => url.searchParams.set(name, value));
  const response = await fetch(url, { headers: { apikey: publishableKey }, cache: "no-store" });
  if (!response.ok) throw new Error(`Footer public content unavailable: ${table}`);
  return response.json() as Promise<T[]>;
}

function publicText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 500) : undefined;
}

export async function getFooterPublicData(): Promise<FooterPublicData> {
  const [settings, shipping] = await Promise.allSettled([
    readPublic<{ key: string; value: unknown }>("store_settings", { key: "eq.returns_summary", select: "key,value", limit: "1" }),
    readPublic<{ public_summary: string | null }>("shipping_profiles", { select: "public_summary", is_active: "eq.true", limit: "1" }),
  ]);
  return {
    returnsSummary: settings.status === "fulfilled" ? publicText(settings.value[0]?.value) : undefined,
    shippingSummary: shipping.status === "fulfilled" ? publicText(shipping.value[0]?.public_summary) : undefined,
  };
}
