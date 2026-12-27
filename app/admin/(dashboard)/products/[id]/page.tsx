import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminForPage } from "@/lib/admin/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
  const [productRes, mediaRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, slug, name, status")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("product_media")
      .select("id, media_type, storage_bucket, storage_path, external_url, alt_text, width, height, sort_order, is_primary, mime_type")
      .eq("product_id", id)
      .order("sort_order", { ascending: true }),
  ]);

  if (!productRes.data) notFound();
  const product = productRes.data;

  return (
    <>
      <div className="admin-page-head">
        <div>
          <Link href="/admin/products" className="admin-link-more" style={{ paddingLeft: 0 }}>
            ← Back to products
          </Link>
          <h1 className="admin-page-title" style={{ marginTop: 4 }}>{product.name}</h1>
          <p className="admin-page-subtitle">
            Manage product images &amp; media ·{" "}
            <Link href={`/products/${product.slug}`} target="_blank" rel="noopener noreferrer" className="admin-order-link">
              View live storefront page
            </Link>
          </p>
        </div>
      </div>

      <ProductMediaManager
        productId={product.id}
        productName={product.name}
        supabaseUrl={process.env.SUPABASE_URL || ""}
        initialMedia={mediaRes.data ?? []}
      />
    </>
  );
}
