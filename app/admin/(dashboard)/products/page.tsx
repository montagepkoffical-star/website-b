import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin/auth";
import { formatAdminMoney } from "@/lib/admin/metrics";
import { getStoreCurrencyAndThreshold } from "@/lib/admin/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ stock?: string; q?: string }>;
}) {
  const auth = await requireAdminForPage("/admin/products");
  if (!auth.ok) return null;

  const sp = await searchParams;
  const lowOnly = sp.stock === "low";
  const q = (sp.q ?? "").trim().toLocaleLowerCase();

  const supabase = await createSupabaseServerClient();
  const { currency, lowStockThreshold } = await getStoreCurrencyAndThreshold(supabase);

  const [productsRes, variantsRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, slug, name, status, currency, is_featured")
      .order("name", { ascending: true }),
    supabase
      .from("product_variants")
      .select("id, product_id, sku, price_minor, stock_quantity, availability_status, inventory_mode, is_active"),
  ]);

  const variantsByProduct = new Map<string, typeof variantsRes.data>();
  for (const v of variantsRes.data ?? []) {
    const arr = variantsByProduct.get(v.product_id) ?? [];
    arr.push(v);
    variantsByProduct.set(v.product_id, arr);
  }

  const rows = (productsRes.data ?? [])
    .map((p) => {
      const variants = (variantsByProduct.get(p.id) ?? []).filter((v) => v.is_active);
      const totalStock = variants.reduce((sum, v) => sum + (v.stock_quantity ?? 0), 0);
      const minPrice = variants.length ? Math.min(...variants.map((v) => v.price_minor)) : null;
      const isLow =
        p.status === "active" &&
        variants.some(
          (v) =>
            v.availability_status === "out_of_stock" ||
            (v.inventory_mode === "tracked" && typeof v.stock_quantity === "number" && v.stock_quantity <= lowStockThreshold),
        );
      const skus = variants.map((v) => v.sku).join(", ");
      return { ...p, totalStock, minPrice, isLow, skus };
    })
    .filter((row) => {
      if (lowOnly && !row.isLow) return false;
      if (q && !`${row.name} ${row.skus} ${row.slug}`.toLocaleLowerCase().includes(q)) return false;
      return true;
    });

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Products</h1>
          <p className="admin-page-subtitle">
            Catalog inventory (low-stock threshold: {lowStockThreshold} units).
          </p>
        </div>
        <Link href="/admin/products/new" className="admin-btn-primary">
          + Add product
        </Link>
      </div>

      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-filter-row">
          <nav className="admin-tabs" aria-label="Product inventory filters">
            <Link
              href={q ? `/admin/products?q=${encodeURIComponent(q)}` : "/admin/products"}
              className="admin-tab"
              aria-current={!lowOnly ? "page" : undefined}
            >
              All products
            </Link>
            <Link
              href={`/admin/products?stock=low${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className="admin-tab"
              aria-current={lowOnly ? "page" : undefined}
            >
              Low stock (≤ {lowStockThreshold})
            </Link>
          </nav>

          <form method="get" action="/admin/products" style={{ display: "flex", gap: 8 }}>
            {lowOnly && <input type="hidden" name="stock" value="low" />}
            <input
              type="search"
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="Search name or SKU…"
              aria-label="Filter products"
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

        {!rows.length ? (
          <div className="admin-empty-state">
            <strong>{lowOnly ? "No low-stock products" : "No matching products"}</strong>
            <p style={{ margin: 0 }}>
              {lowOnly
                ? `All active tracked variants currently have more than ${lowStockThreshold} units.`
                : "Try clearing the search query."}
            </p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Status</th>
                  <th className="admin-num">Price</th>
                  <th className="admin-num">Stock</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <Link href={`/admin/products/${p.id}`} className="admin-order-link">
                          {p.name}
                        </Link>
                        <Link
                          href={`/products/${p.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: 12, color: "var(--admin-muted-fg)" }}
                        >
                          Storefront ↗
                        </Link>
                      </div>
                    </td>
                    <td style={{ color: "var(--admin-muted-fg)", fontSize: 13 }}>{p.skus || "—"}</td>
                    <td>
                      <span
                        className={`admin-pill ${
                          p.status === "active"
                            ? "admin-pill-success"
                            : p.status === "archived"
                              ? "admin-pill-neutral"
                              : "admin-pill-warning"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="admin-num admin-tabular">
                      {p.minPrice !== null ? formatAdminMoney(p.minPrice, p.currency || currency) : "—"}
                    </td>
                    <td className="admin-num admin-tabular">
                      <span className={`admin-pill ${p.isLow ? "admin-pill-danger" : "admin-pill-neutral"}`}>
                        {p.totalStock}
                      </span>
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
