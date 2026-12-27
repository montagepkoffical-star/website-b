import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";
import { adminFetch } from "@/app/api/orders/supabase-admin";
import { parseProductInput, revalidateCatalogPaths } from "@/lib/admin/product-payload";

export async function POST(request: NextRequest) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = parseProductInput(body, "create");
  if (!parsed.ok) {
    return NextResponse.json({ message: parsed.message }, { status: 400 });
  }

  const data = parsed.data;

  const [existingSlugRes, existingSkuRes] = await Promise.all([
    adminFetch(`products?slug=eq.${encodeURIComponent(data.slug)}&select=id&limit=1`),
    adminFetch(`product_variants?sku=eq.${encodeURIComponent(data.sku)}&select=id&limit=1`),
  ]);

  if (!existingSlugRes.ok || !existingSkuRes.ok) {
    return NextResponse.json({ message: "Could not verify product uniqueness." }, { status: 503 });
  }

  const slugMatches = (await existingSlugRes.json()) as { id: string }[];
  if (slugMatches.length > 0) {
    return NextResponse.json(
      { message: `A product with slug "${data.slug}" already exists. Choose a different URL slug.` },
      { status: 409 },
    );
  }

  const skuMatches = (await existingSkuRes.json()) as { id: string }[];
  if (skuMatches.length > 0) {
    return NextResponse.json(
      { message: `SKU "${data.sku}" is already used by another product.` },
      { status: 409 },
    );
  }

  const productId = randomUUID();
  const nowIso = new Date().toISOString();

  const insertProductRes = await adminFetch("products", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      id: productId,
      slug: data.slug,
      name: data.name,
      short_description: data.shortDescription,
      description: data.description,
      card_attribute: data.cardAttribute,
      brand: data.brand,
      status: data.status,
      published_at: data.status === "active" ? nowIso : null,
      currency: "PKR",
      is_featured: data.isFeatured,
      extra_details: data.extraDetails,
      created_at: nowIso,
      updated_at: nowIso,
    }),
  });

  if (!insertProductRes.ok) {
    const errText = await insertProductRes.text().catch(() => "");
    return NextResponse.json(
      { message: `Could not create product: ${errText.slice(0, 140)}` },
      { status: 503 },
    );
  }

  const variantId = randomUUID();
  const insertVariantRes = await adminFetch("product_variants", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      id: variantId,
      product_id: productId,
      sku: data.sku,
      title: "Default",
      option_signature: "default",
      price_minor: data.priceMinor,
      compare_at_price_minor: data.compareAtMinor,
      is_active: true,
      is_default: true,
      inventory_mode: "tracked",
      stock_quantity: data.stockQuantity,
      availability_status: data.availabilityStatus,
      sort_order: 0,
    }),
  });

  if (!insertVariantRes.ok) {
    await adminFetch(`products?id=eq.${encodeURIComponent(productId)}`, { method: "DELETE" });
    const errText = await insertVariantRes.text().catch(() => "");
    return NextResponse.json(
      { message: `Could not create product pricing & stock variant: ${errText.slice(0, 140)}` },
      { status: 503 },
    );
  }

  if (data.categoryIds.length > 0) {
    const catRes = await adminFetch("product_categories", {
      method: "POST",
      body: JSON.stringify(
        data.categoryIds.map((categoryId, index) => ({
          product_id: productId,
          category_id: categoryId,
          is_primary: index === 0,
        })),
      ),
    });
    if (!catRes.ok) {
      // Non-fatal: product & variant are live; caller can re-assign categories.
      console.error("Failed assigning initial categories", await catRes.text().catch(() => ""));
    }
  }

  revalidateCatalogPaths([data.slug], productId);

  return NextResponse.json(
    {
      product: {
        id: productId,
        slug: data.slug,
        name: data.name,
        status: data.status,
      },
    },
    { status: 201 },
  );
}
