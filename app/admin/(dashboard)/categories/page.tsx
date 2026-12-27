import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const auth = await requireAdminForPage("/admin/categories");
  if (!auth.ok) return null;

  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLocaleLowerCase();

  const supabase = await createSupabaseServerClient();
  const [catsRes, linksRes] = await Promise.all([
    supabase.from("categories").select("id, slug, name, is_active, sort_order").order("sort_order", { ascending: true }),
    supabase.from("product_categories").select("category_id, product_id"),
  ]);

  const counts = new Map<string, number>();
  for (const row of linksRes.data ?? []) {
    counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
  }

  const rows = (catsRes.data ?? []).filter((c) => !q || `${c.name} ${c.slug}`.toLocaleLowerCase().includes(q));

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Categories</h1>
          <p className="admin-page-subtitle">{rows.length} categories in catalog.</p>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Status</th>
                <th className="admin-num">Products</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((cat) => (
                <tr key={cat.id}>
                  <td>
                    <Link href={`/admin/products?q=`} className="admin-order-link">
                      {cat.name}
                    </Link>
                  </td>
                  <td style={{ color: "var(--admin-muted-fg)" }}>{cat.slug}</td>
                  <td>
                    <span className={`admin-pill ${cat.is_active ? "admin-pill-success" : "admin-pill-neutral"}`}>
                      {cat.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="admin-num admin-tabular">{counts.get(cat.id) ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
