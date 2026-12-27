import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminForPage } from "@/lib/admin/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseExtraDetails } from "@/lib/admin/product-payload";
import ProductEditorForm from "../_components/ProductEditorForm";
import ProductMediaManager from "./ProductMediaManager";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireAdminForPage(`/admin/products/${id}`);
  if (!auth.ok) return null;
  if (!UUID_PATTERN.test(id)) notFound();

  const supabase = await createSupabaseServerClient();
  const [productRes, variantRes, prodCatsRes, categoriesRes, mediaRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, slug, name, short_description, description, card_attribute, brand, status, is_featured, extra_details")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("product_variants")
      .select("id, sku, price_minor, compare_at_price_minor, stock_quantity, is_default, sort_order")
      .eq("product_id", id)
      .order("is_default", { ascending: false })
      .order("sort_order", { ascending: true })
      .limit(1),
    supabase
      .from("product_categories")
      .select("category_id")
      .eq("product_id", id),
    supabase
      .from("categories")
      .select("id, name, slug")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("product_media")
      .select("id, media_type, storage_bucket, storage_path, external_url, alt_text, width, height, sort_order, is_primary, mime_type")
      .eq("product_id", id)
      .order("sort_order", { ascending: true }),
  ]);

  if (!productRes.data) notFound();
  const product = productRes.data;
  const variant = variantRes.data?.[0] ?? null;

  return (
    <>
      <div className="admin-page-head">
        <div>
          <Link href="/admin/products" className="admin-link-more" style={{ paddingLeft: 0 }}>
            ← Back to products
          </Link>
          <h1 className="admin-page-title" style={{ marginTop: 4 }}>{product.name}</h1>
          <p className="admin-page-subtitle">
            Edit product details, pricing, stock, extra specs, and media order ·{" "}
            <Link href={`/products/${product.slug}`} target="_blank" rel="noopener noreferrer" className="admin-order-link">
              View live storefront page
            </Link>
          </p>
        </div>
      </div>

      <ProductEditorForm
        mode="edit"
        categories={categoriesRes.data ?? []}
        initial={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          shortDescription: product.short_description ?? "",
          description: product.description ?? "",
          cardAttribute: product.card_attribute ?? "",
          brand: product.brand ?? "MontagePK",
          status:
            product.status === "draft" || product.status === "archived"
              ? product.status
              : "active",
          isFeatured: Boolean(product.is_featured),
          pricePkr: variant ? String(Math.round(variant.price_minor / 100)) : "0",
          compareAtPkr:
            variant?.compare_at_price_minor != null
              ? String(Math.round(variant.compare_at_price_minor / 100))
              : "",
          sku: variant?.sku ?? "",
          stockQuantity:
            variant?.stock_quantity != null ? String(variant.stock_quantity) : "0",
          categoryIds: (prodCatsRes.data ?? []).map((c) => c.category_id),
          extraDetails: parseExtraDetails(product.extra_details),
        }}
      />

      <ProductMediaManager
        productId={product.id}
        productName={product.name}
        supabaseUrl={process.env.SUPABASE_URL || ""}
        initialMedia={mediaRes.data ?? []}
      />
    </>
  );
}
