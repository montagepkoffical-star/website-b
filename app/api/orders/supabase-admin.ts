export type OrderRow = {
  id: string;
  order_number: number;
  channel: "online" | "whatsapp";
  status: string;
  status_updated_at: string;
  confirmed_at: string | null;
  currency: string;
  total_minor: number;
  customer_email: string;
  customer_phone: string;
  customer_name: string;
  city: string;
  province: string | null;
  postal_code: string | null;
  country: string;
  meta_context: {
    userAgent?: string;
    ip?: string;
    fbp?: string;
    fbc?: string;
    fbclid?: string;
    externalId?: string;
    sourceUrl?: string;
  } | null;
  meta_purchase_claimed_at: string | null;
  meta_purchase_sent_at: string | null;
};

export function adminConfig() {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return base && key ? { base, key } : null;
}

export async function adminFetch(path: string, init: RequestInit = {}) {
  const config = adminConfig();
  if (!config) throw new Error("Supabase admin configuration is missing");
  return fetch(`${config.base}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: config.key,
      "content-type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
  });
}
