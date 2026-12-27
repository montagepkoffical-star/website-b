import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin/auth";
import {
  formatAdminDateTime,
  formatAdminMoney,
  getPaymentStatusMeta,
} from "@/lib/admin/metrics";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import StatusBadge from "../../_components/StatusBadge";
import OrderInlineStatusControl from "./OrderInlineStatusControl";

const STATUS_TABS = [
  { id: "all", label: "All orders" },
  { id: "pending", label: "Pending confirmation" },
  { id: "confirmed", label: "Approved (To dispatch)" },
  { id: "fulfilled", label: "Fulfilled" },
  { id: "cancelled", label: "Rejected / Cancelled" },
];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const auth = await requireAdminForPage("/admin/orders");
  if (!auth.ok) return null;

  const sp = await searchParams;
  const activeStatus = STATUS_TABS.some((t) => t.id === sp.status) ? sp.status! : "all";
  const q = (sp.q ?? "").trim().slice(0, 80);

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("orders")
    .select("id, order_number, customer_name, customer_phone, city, channel, status, total_minor, currency, items_summary, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);

  if (activeStatus !== "all") {
    query = query.eq("status", activeStatus);
  }
  if (q) {
    const safe = q.replace(/[\\%_]/g, (m) => `\\${m}`);
    const num = /^\d+$/.test(q.replace(/^#/, "")) ? Number(q.replace(/^#/, "")) : null;
    if (num !== null && Number.isSafeInteger(num)) {
      query = query.or(`order_number.eq.${num},customer_name.ilike.%${safe}%`);
    } else {
      query = query.or(`customer_name.ilike.%${safe}%,customer_phone.ilike.%${safe}%,city.ilike.%${safe}%`);
    }
  }

  const { data: orders, error } = await query;

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Orders</h1>
          <p className="admin-page-subtitle">
            Website and WhatsApp orders stored in Supabase ({orders?.length ?? 0} shown).
          </p>
        </div>
      </div>

      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-filter-row">
          <nav className="admin-tabs" aria-label="Order status filters">
            {STATUS_TABS.map((tab) => {
              const href =
                tab.id === "all"
                  ? q
                    ? `/admin/orders?q=${encodeURIComponent(q)}`
                    : "/admin/orders"
                  : `/admin/orders?status=${tab.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
              return (
                <Link
                  key={tab.id}
                  href={href}
                  className="admin-tab"
                  aria-current={activeStatus === tab.id ? "page" : undefined}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          <form method="get" action="/admin/orders" style={{ display: "flex", gap: 8 }}>
            {activeStatus !== "all" && <input type="hidden" name="status" value={activeStatus} />}
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search # or customer…"
              aria-label="Filter orders"
              style={{
                minHeight: 36,
                padding: "0 12px",
                borderRadius: "var(--admin-radius-md)",
                border: "1px solid var(--admin-input-outline)",
                fontSize: 13,
              }}
            />
            <button type="submit" className="admin-btn-secondary" style={{ minHeight: 36 }}>
              Filter
            </button>
          </form>
        </div>

        <div className="admin-orders-legend" aria-label="Order status guide">
          <span className="admin-pill admin-pill-warning">Pending = Call customer to confirm</span>
          <span className="admin-pill admin-pill-info">Approved = Confirmed &amp; Meta Purchase sent</span>
          <span className="admin-pill admin-pill-success">Fulfilled = Delivered &amp; COD collected</span>
          <span className="admin-pill admin-pill-danger">Rejected = Cancelled / Declined</span>
        </div>

        {error ? (
          <div className="admin-alert admin-alert-danger" role="alert">
            Could not load orders: {error.message}
          </div>
        ) : !orders?.length ? (
          <div className="admin-empty-state">
            <strong>No matching orders</strong>
            <p style={{ margin: 0 }}>Try changing the status tab or search term.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Source</th>
                  <th className="admin-num">Amount</th>
                  <th>Payment</th>
                  <th>Status &amp; confirmation</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/admin/orders/${order.id}`} className="admin-order-link admin-tabular">
                        #{order.order_number}
                      </Link>
                    </td>
                    <td style={{ whiteSpace: "nowrap", color: "var(--admin-muted-fg)" }}>
                      {formatAdminDateTime(order.created_at)}
                    </td>
                    <td>
                      <div>{order.customer_name}</div>
                      <small style={{ color: "var(--admin-muted-fg)" }}>
                        {order.customer_phone} · {order.city}
                      </small>
                    </td>
                    <td>
                      <span className="admin-pill admin-pill-neutral">
                        {order.channel === "whatsapp" ? "WhatsApp" : "Website"}
                      </span>
                    </td>
                    <td className="admin-num admin-tabular" style={{ fontWeight: 600 }}>
                      {formatAdminMoney(order.total_minor, order.currency)}
                    </td>
                    <td>
                      <StatusBadge meta={getPaymentStatusMeta(order.status)} />
                    </td>
                    <td>
                      <OrderInlineStatusControl
                        orderId={order.id}
                        orderNumber={order.order_number}
                        currentStatus={order.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
