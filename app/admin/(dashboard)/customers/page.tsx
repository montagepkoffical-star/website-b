import Link from "next/link";
import { extractOrderAttribution, type OrderForAttribution } from "@/lib/admin/attribution";
import { requireAdminForPage } from "@/lib/admin/auth";
import { formatAdminDateTime, formatAdminMoney } from "@/lib/admin/metrics";
import { isMissingUtmColumnError, ORDER_UTM_SELECT_COLUMNS } from "@/lib/admin/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type CustomerOrderRow = OrderForAttribution & {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  city: string;
  currency: string;
  created_at: string;
};

export default async function AdminCustomersPage() {
  const auth = await requireAdminForPage("/admin/customers");
  if (!auth.ok) return null;

  const supabase = await createSupabaseServerClient();
  const baseSelect = "id, customer_name, customer_email, customer_phone, city, channel, total_minor, currency, status, created_at";

  const primaryRes = await supabase
    .from("orders")
    .select(`${baseSelect}, ${ORDER_UTM_SELECT_COLUMNS}`)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(500);

  let orders = (primaryRes.data ?? []) as unknown as CustomerOrderRow[];
  let queryError = primaryRes.error;

  if (queryError && isMissingUtmColumnError(queryError)) {
    const fallbackRes = await supabase
      .from("orders")
      .select(`${baseSelect}, meta_context`)
      .neq("status", "cancelled")
      .order("created_at", { ascending: false })
      .limit(500);
    orders = (fallbackRes.data ?? []) as unknown as CustomerOrderRow[];
    queryError = fallbackRes.error;
  }

  const byCustomer = new Map<
    string,
    {
      name: string;
      email: string;
      phone: string;
      city: string;
      orderCount: number;
      totalMinor: number;
      currency: string;
      lastOrderAt: string;
      latestOrderId: string;
      sourceLabel: string;
      utmCampaign: string | null;
      hasUtm: boolean;
    }
  >();

  for (const o of orders) {
    const key = o.customer_phone || o.customer_email;
    const attr = extractOrderAttribution(o);
    const existing = byCustomer.get(key);
    if (existing) {
      existing.orderCount += 1;
      existing.totalMinor += o.total_minor;
      // Prefer earliest non-direct UTM attribution if latest order didn't carry UTMs
      if (!existing.hasUtm && attr.hasUtm) {
        existing.sourceLabel = attr.sourceLabel;
        existing.utmCampaign = attr.utmCampaign;
        existing.hasUtm = true;
      }
    } else {
      byCustomer.set(key, {
        name: o.customer_name,
        email: o.customer_email,
        phone: o.customer_phone,
        city: o.city,
        orderCount: 1,
        totalMinor: o.total_minor,
        currency: o.currency,
        lastOrderAt: o.created_at,
        latestOrderId: o.id,
        sourceLabel: attr.sourceLabel,
        utmCampaign: attr.utmCampaign,
        hasUtm: attr.hasUtm,
      });
    }
  }

  const customers = [...byCustomer.values()];

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Customers</h1>
          <p className="admin-page-subtitle">
            Derived from non-cancelled orders ({customers.length} unique customers).
          </p>
        </div>
      </div>

      <div className="admin-card">
        {queryError ? (
          <div className="admin-alert admin-alert-danger" role="alert">
            Could not load customers: {queryError.message}
          </div>
        ) : !customers.length ? (
          <div className="admin-empty-state">
            <strong>No customers yet</strong>
            <p style={{ margin: 0 }}>Customers appear once orders are placed on MontagePK.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>City</th>
                  <th>Contact</th>
                  <th>Acquisition</th>
                  <th className="admin-num">Orders</th>
                  <th className="admin-num">Total spent</th>
                  <th>Last order</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={`${c.phone}-${c.email}`}>
                    <td>
                      <Link href={`/admin/orders/${c.latestOrderId}`} className="admin-order-link">
                        {c.name}
                      </Link>
                    </td>
                    <td>{c.city}</td>
                    <td style={{ color: "var(--admin-muted-fg)", fontSize: 13 }}>
                      <div className="admin-tabular">{c.phone}</div>
                      <div>{c.email}</div>
                    </td>
                    <td>
                      <span className={`admin-pill ${c.hasUtm ? "admin-pill-info" : "admin-pill-neutral"}`}>
                        {c.sourceLabel}
                      </span>
                      {c.utmCampaign && (
                        <div style={{ marginTop: 4, fontSize: 12 }}>
                          <Link
                            href={`/admin/orders?campaign=${encodeURIComponent(c.utmCampaign)}`}
                            className="admin-utm-link"
                          >
                            {c.utmCampaign}
                          </Link>
                        </div>
                      )}
                    </td>
                    <td className="admin-num admin-tabular">{c.orderCount}</td>
                    <td className="admin-num admin-tabular" style={{ fontWeight: 600 }}>
                      {formatAdminMoney(c.totalMinor, c.currency)}
                    </td>
                    <td style={{ color: "var(--admin-muted-fg)" }}>{formatAdminDateTime(c.lastOrderAt)}</td>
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
