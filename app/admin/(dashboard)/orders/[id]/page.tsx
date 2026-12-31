import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminForPage } from "@/lib/admin/auth";
import {
  formatAdminDateTime,
  formatAdminMoney,
  getOrderStatusMeta,
  getPaymentStatusMeta,
} from "@/lib/admin/metrics";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import StatusBadge from "../../../_components/StatusBadge";
import OrderStatusActions from "./OrderStatusActions";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireAdminForPage(`/admin/orders/${id}`);
  if (!auth.ok) return null;
  if (!uuidPattern.test(id)) notFound();

  const supabase = await createSupabaseServerClient();
  const [orderRes, itemsRes, trackingRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, order_number, channel, status, customer_name, customer_email, customer_phone, address_line1, address_line2, city, province, postal_code, country, currency, subtotal_minor, discount_minor, shipping_minor, total_minor, created_at, confirmed_at, status_updated_at, meta_context",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("order_items")
      .select("id, product_name, variant_title, variant_sku, quantity, base_unit_minor, charged_unit_minor, line_total_minor")
      .eq("order_id", id),
    supabase
      .from("order_tracking_events")
      .select("id, event_name, status, attempts, sent_at, last_error")
      .eq("order_id", id)
      .order("created_at", { ascending: true }),
  ]);

  if (!orderRes.data) notFound();
  const order = orderRes.data;
  const metaCtx = (order.meta_context ?? {}) as {
    fbc?: string;
    fbp?: string;
    fbclid?: string;
    externalId?: string;
    ip?: string;
    userAgent?: string;
  };
  const nameWords = order.customer_name.trim().split(/\s+/).filter(Boolean);
  const matchSignals = [
    { label: "Email", ok: Boolean(order.customer_email) },
    { label: "Phone", ok: Boolean(order.customer_phone) },
    { label: "First name", ok: nameWords.length >= 1 },
    { label: "Surname", ok: nameWords.length >= 2 },
    { label: "City", ok: Boolean(order.city) },
    { label: "Province", ok: Boolean(order.province) },
    { label: "Postcode", ok: Boolean(order.postal_code) },
    { label: "Country", ok: Boolean(order.country) },
    { label: "External ID", ok: Boolean(metaCtx.externalId) },
    { label: "Browser ID (fbp)", ok: Boolean(metaCtx.fbp) },
    { label: "Click ID (fbc)", ok: Boolean(metaCtx.fbc || metaCtx.fbclid) },
    { label: "IP & UA", ok: Boolean(metaCtx.ip && metaCtx.userAgent) },
  ];

  return (
    <>
      <div className="admin-page-head">
        <div>
          <Link href="/admin/orders" className="admin-link-more" style={{ paddingLeft: 0 }}>
            ← Back to orders
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
            <h1 className="admin-page-title admin-tabular">Order #{order.order_number}</h1>
            <StatusBadge meta={getOrderStatusMeta(order.status)} />
            <StatusBadge meta={getPaymentStatusMeta(order.status)} />
            <span className="admin-pill admin-pill-neutral">
              {order.channel === "whatsapp" ? "WhatsApp" : "Website"}
            </span>
          </div>
          <p className="admin-page-subtitle">Placed {formatAdminDateTime(order.created_at)}</p>
        </div>

        <OrderStatusActions orderId={order.id} currentStatus={order.status} />
      </div>

      <div className="admin-detail-grid">
        <section className="admin-card">
          <div className="admin-card-head">
            <h2 className="admin-card-title">Items</h2>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="admin-num">Qty</th>
                  <th className="admin-num">Unit</th>
                  <th className="admin-num">Line total</th>
                </tr>
              </thead>
              <tbody>
                {(itemsRes.data ?? []).map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{item.product_name}</div>
                      {(item.variant_title || item.variant_sku) && (
                        <small style={{ color: "var(--admin-muted-fg)" }}>
                          {[item.variant_title, item.variant_sku ? `SKU: ${item.variant_sku}` : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      )}
                    </td>
                    <td className="admin-num admin-tabular">{item.quantity}</td>
                    <td className="admin-num admin-tabular">
                      {formatAdminMoney(item.charged_unit_minor, order.currency)}
                    </td>
                    <td className="admin-num admin-tabular" style={{ fontWeight: 600 }}>
                      {formatAdminMoney(item.line_total_minor, order.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="admin-kv" style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--admin-border)" }}>
            <div>
              <dt>Subtotal</dt>
              <dd className="admin-tabular">{formatAdminMoney(order.subtotal_minor, order.currency)}</dd>
            </div>
            {order.discount_minor > 0 && (
              <div>
                <dt>Quantity discount</dt>
                <dd className="admin-tabular">−{formatAdminMoney(order.discount_minor, order.currency)}</dd>
              </div>
            )}
            <div>
              <dt>Delivery</dt>
              <dd className="admin-tabular">
                {(order.shipping_minor ?? 0) === 0
                  ? "Free"
                  : formatAdminMoney(order.shipping_minor ?? 0, order.currency)}
              </dd>
            </div>
            <div style={{ fontSize: 16 }}>
              <dt style={{ color: "var(--admin-fg)", fontWeight: 600 }}>Total</dt>
              <dd className="admin-tabular" style={{ fontWeight: 700 }}>
                {formatAdminMoney(order.total_minor, order.currency)}
              </dd>
            </div>
          </dl>
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <section className="admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">Customer & delivery</h2>
            </div>
            <dl className="admin-kv">
              <div>
                <dt>Name</dt>
                <dd>{order.customer_name}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd className="admin-tabular">{order.customer_phone}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{order.customer_email}</dd>
              </div>
              <div>
                <dt>Address</dt>
                <dd>
                  {order.address_line1}
                  {order.address_line2 ? `, ${order.address_line2}` : ""}
                </dd>
              </div>
              <div>
                <dt>City / Postal</dt>
                <dd>
                  {order.city}, {order.postal_code}
                </dd>
              </div>
              {order.province && (
                <div>
                  <dt>Province / Region</dt>
                  <dd>{order.province}</dd>
                </div>
              )}
              <div>
                <dt>Country</dt>
                <dd>{order.country}</dd>
              </div>
            </dl>
          </section>

          <section className="admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">Meta CAPI tracking</h2>
            </div>
            {!trackingRes.data?.length ? (
              <p style={{ margin: 0, color: "var(--admin-muted-fg)", fontSize: 13 }}>
                No tracking events queued for this order.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {trackingRes.data.map((evt) => (
                  <div
                    key={evt.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 13 }}>{evt.event_name}</strong>
                      <div style={{ fontSize: 12, color: "var(--admin-muted-fg)" }}>
                        Attempts: {evt.attempts}
                        {evt.last_error ? ` · ${evt.last_error}` : ""}
                      </div>
                    </div>
                    <span
                      className={`admin-pill ${
                        evt.status === "sent"
                          ? "admin-pill-success"
                          : evt.status === "failed"
                            ? "admin-pill-danger"
                            : "admin-pill-warning"
                      }`}
                    >
                      {evt.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--admin-border)" }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--admin-muted-fg)", marginBottom: 8 }}>
                Match quality signals ({matchSignals.filter((s) => s.ok).length}/{matchSignals.length})
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {matchSignals.map((sig) => (
                  <span
                    key={sig.label}
                    className={`admin-pill ${sig.ok ? "admin-pill-success" : "admin-pill-neutral"}`}
                  >
                    {sig.ok ? "✓ " : "— "}
                    {sig.label}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
