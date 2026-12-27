import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin/auth";
import { formatAdminDateTime, formatAdminMoney } from "@/lib/admin/metrics";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminCustomersPage() {
  const auth = await requireAdminForPage("/admin/customers");
  if (!auth.ok) return null;

  const supabase = await createSupabaseServerClient();
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, customer_name, customer_email, customer_phone, city, total_minor, currency, status, created_at")
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(500);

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
    }
  >();

  for (const o of orders ?? []) {
    const key = o.customer_phone || o.customer_email;
    const existing = byCustomer.get(key);
    if (existing) {
      existing.orderCount += 1;
      existing.totalMinor += o.total_minor;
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
        {error ? (
          <div className="admin-alert admin-alert-danger" role="alert">
            Could not load customers: {error.message}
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
