import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import ProductEditorForm from "../_components/ProductEditorForm";

export default async function AdminNewProductPage() {
  const auth = await requireAdminForPage("/admin/products/new");
  if (!auth.ok) return null;

  const supabase = await createSupabaseServerClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("id, name, slug")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  return (
    <>
      <div className="admin-page-head">
        <div>
          <Link href="/admin/products" className="admin-link-more" style={{ paddingLeft: 0 }}>
            ← Back to products
          </Link>
          <h1 className="admin-page-title" style={{ marginTop: 4 }}>
            Add new product
          </h1>
          <p className="admin-page-subtitle">
            Create a product with pricing, inventory, extra details, images, and demo videos.
          </p>
        </div>
      </div>

      <ProductEditorForm
        mode="create"
        categories={categories ?? []}
        initial={{
          name: "",
          slug: "",
          shortDescription: "",
          description: "",
          cardAttribute: "",
          brand: "MontagePK",
          status: "active",
          isFeatured: false,
          pricePkr: "",
          compareAtPkr: "",
          sku: "",
          stockQuantity: "100",
          categoryIds: [],
          extraDetails: [{ label: "", value: "" }],
        }}
      />
    </>
  );
}
