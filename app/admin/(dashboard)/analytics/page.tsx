import Image from "next/image";
import Link from "next/link";
import { Package } from "lucide-react";
import { requireAdminForPage } from "@/lib/admin/auth";
import {
  aggregateBestSellers,
  formatAdminMoney,
  isNetSalesEligible,
  resolveDateRange,
} from "@/lib/admin/metrics";
import { getStoreCurrencyAndThreshold } from "@/lib/admin/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; from?: string; to?: string }>;
}) {
  const auth = await requireAdminForPage("/admin/analytics");
  if (!auth.ok) return null;

  const sp = await searchParams;
  const range = resolveDateRange({ preset: sp.preset, from: sp.from, to: sp.to });
  const supabase = await createSupabaseServerClient();
  const { currency } = await getStoreCurrencyAndThreshold(supabase);

  const { data: orders } = await supabase
    .from("orders")
    .select("id, channel, status, total_minor")
    .gte("created_at", range.startUtcISO)
    .lt("created_at", range.endExclusiveUtcISO);

  const eligibleOrders = (orders ?? []).filter((o) => isNetSalesEligible(o.status));
  const onlineSales = eligibleOrders
    .filter((o) => o.channel === "online")
    .reduce((sum, o) => sum + o.total_minor, 0);
  const whatsappSales = eligibleOrders
    .filter((o) => o.channel === "whatsapp")
    .reduce((sum, o) => sum + o.total_minor, 0);

  const eligibleIds = eligibleOrders.map((o) => o.id);
  let topProducts: ReturnType<typeof aggregateBestSellers> = [];

  if (eligibleIds.length) {
    const { data: items } = await supabase
      .from("order_items")
      .select("order_id, product_id, product_name, quantity, line_total_minor")
      .in("order_id", eligibleIds);

    const productIds = [...new Set((items ?? []).map((i) => i.product_id))];
    const mediaMap = new Map<string, string>();
    if (productIds.length) {
      const { data: media } = await supabase
        .from("product_media")
        .select("product_id, storage_bucket, storage_path, external_url, is_primary, sort_order")
        .in("product_id", productIds)
        .eq("media_type", "image")
        .order("is_primary", { ascending: false })
        .order("sort_order", { ascending: true });

      const base = process.env.SUPABASE_URL;
      for (const m of media ?? []) {
        if (!mediaMap.has(m.product_id)) {
          const url = m.external_url || (base && m.storage_bucket && m.storage_path ? `${base}/storage/v1/object/public/${m.storage_bucket}/${m.storage_path}` : null);
          if (url) mediaMap.set(m.product_id, url);
        }
      }
    }
    topProducts = aggregateBestSellers(items ?? [], new Set(eligibleIds), mediaMap, 20);
  }

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Analytics</h1>
          <p className="admin-page-subtitle">
            Confirmed & fulfilled sales report for {range.label}.
          </p>
        </div>
        <Link href="/admin" className="admin-btn-secondary">
          Back to Overview
        </Link>
      </div>

      <div className="admin-kpi-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <article className="admin-kpi-card">
          <span className="admin-kpi-label">Website checkout sales</span>
          <div className="admin-kpi-value admin-tabular">{formatAdminMoney(onlineSales, currency)}</div>
        </article>
        <article className="admin-kpi-card">
          <span className="admin-kpi-label">WhatsApp order sales</span>
          <div className="admin-kpi-value admin-tabular">{formatAdminMoney(whatsappSales, currency)}</div>
        </article>
        <article className="admin-kpi-card">
          <span className="admin-kpi-label">Confirmed orders</span>
          <div className="admin-kpi-value admin-tabular">{eligibleOrders.length}</div>
        </article>
      </div>

      <section className="admin-card">
        <div className="admin-card-head">
          <h2 className="admin-card-title">Best-selling products ({range.label})</h2>
        </div>

        {!topProducts.length ? (
          <div className="admin-empty-state">
            <strong>No confirmed product sales in this period</strong>
            <p style={{ margin: 0 }}>Confirm pending orders to include their line items here.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="admin-num">Units sold</th>
                  <th className="admin-num">Net sales</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((p) => (
                  <tr key={p.productId}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div className="admin-product-thumb" style={{ width: 40, height: 40 }}>
                          {p.imageUrl ? (
                            <Image src={p.imageUrl} alt={p.name} fill sizes="40px" />
                          ) : (
                            <Package size={16} aria-hidden="true" />
                          )}
                        </div>
                        <span>{p.name}</span>
                      </div>
                    </td>
                    <td className="admin-num admin-tabular">{p.unitsSold}</td>
                    <td className="admin-num admin-tabular" style={{ fontWeight: 600 }}>
                      {formatAdminMoney(p.netProductSalesMinor, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
