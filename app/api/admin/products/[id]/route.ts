import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";
import { adminFetch } from "@/app/api/orders/supabase-admin";
import {
  UUID_PATTERN,
  parseProductInput,
  revalidateCatalogPaths,
} from "@/lib/admin/product-payload";

type ExistingProductRow = {
  id: string;
  slug: string;
  published_at: string | null;
};

type ExistingVariantRow = {
  id: string;
  sku: string;
};

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ message: "Invalid product ID." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = parseProductInput(body, "update");
  if (!parsed.ok) {
    return NextResponse.json({ message: parsed.message }, { status: 400 });
  }
  const data = parsed.data;

  const [existingRes, slugConflictRes, variantsRes] = await Promise.all([
    adminFetch(`products?id=eq.${encodeURIComponent(id)}&select=id,slug,published_at&limit=1`),
    adminFetch(`products?slug=eq.${encodeURIComponent(data.slug)}&id=neq.${encodeURIComponent(id)}&select=id&limit=1`),
    adminFetch(`product_variants?product_id=eq.${encodeURIComponent(id)}&select=id,sku&order=is_default.desc,sort_order.asc&limit=1`),
  ]);

  if (!existingRes.ok || !slugConflictRes.ok || !variantsRes.ok) {
    return NextResponse.json({ message: "Could not load product details." }, { status: 503 });
  }

  const existing = ((await existingRes.json()) as ExistingProductRow[])[0];
  if (!existing) {
    return NextResponse.json({ message: "Product not found." }, { status: 404 });
  }

  const slugConflicts = (await slugConflictRes.json()) as { id: string }[];
  if (slugConflicts.length > 0) {
    return NextResponse.json(
      { message: `Slug "${data.slug}" is already used by another product.` },
      { status: 409 },
    );
  }

  const primaryVariant = ((await variantsRes.json()) as ExistingVariantRow[])[0] ?? null;

  const skuConflictQuery = primaryVariant
    ? `product_variants?sku=eq.${encodeURIComponent(data.sku)}&id=neq.${encodeURIComponent(primaryVariant.id)}&select=id&limit=1`
    : `product_variants?sku=eq.${encodeURIComponent(data.sku)}&select=id&limit=1`;
  const skuConflictRes = await adminFetch(skuConflictQuery);
  if (!skuConflictRes.ok) {
    return NextResponse.json({ message: "Could not check SKU uniqueness." }, { status: 503 });
  }
  const skuConflicts = (await skuConflictRes.json()) as { id: string }[];
  if (skuConflicts.length > 0) {
    return NextResponse.json(
      { message: `SKU "${data.sku}" is already used by another variant.` },
      { status: 409 },
    );
  }

  const nowIso = new Date().toISOString();
  const updateProductRes = await adminFetch(`products?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({
      name: data.name,
      slug: data.slug,
      short_description: data.shortDescription,
      description: data.description,
      card_attribute: data.cardAttribute,
      brand: data.brand,
      status: data.status,
      published_at:
        data.status === "active"
          ? existing.published_at ?? nowIso
          : existing.published_at,
      is_featured: data.isFeatured,
      extra_details: data.extraDetails,
      updated_at: nowIso,
    }),
  });

  if (!updateProductRes.ok) {
    const errText = await updateProductRes.text().catch(() => "");
    return NextResponse.json(
      { message: `Could not update product: ${errText.slice(0, 140)}` },
      { status: 503 },
    );
  }

  if (primaryVariant) {
    const updateVarRes = await adminFetch(
      `product_variants?id=eq.${encodeURIComponent(primaryVariant.id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          sku: data.sku,
          price_minor: data.priceMinor,
          compare_at_price_minor: data.compareAtMinor,
          inventory_mode: "tracked",
          stock_quantity: data.stockQuantity,
          availability_status: data.availabilityStatus,
        }),
      },
    );
    if (!updateVarRes.ok) {
      const errText = await updateVarRes.text().catch(() => "");
      return NextResponse.json(
        { message: `Product saved, but pricing/stock failed: ${errText.slice(0, 140)}` },
        { status: 503 },
      );
    }
  } else {
    const insertVarRes = await adminFetch("product_variants", {
      method: "POST",
      body: JSON.stringify({
        id: randomUUID(),
        product_id: id,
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
    if (!insertVarRes.ok) {
      const errText = await insertVarRes.text().catch(() => "");
      return NextResponse.json(
        { message: `Product saved, but default variant creation failed: ${errText.slice(0, 140)}` },
        { status: 503 },
      );
    }
  }

  // Sync product_categories cleanly
  await adminFetch(`product_categories?product_id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (data.categoryIds.length > 0) {
    await adminFetch("product_categories", {
      method: "POST",
      body: JSON.stringify(
        data.categoryIds.map((categoryId, index) => ({
          product_id: id,
          category_id: categoryId,
          is_primary: index === 0,
        })),
      ),
    });
  }

  revalidateCatalogPaths([existing.slug, data.slug], id);

  return NextResponse.json({
    ok: true,
    product: {
      id,
      slug: data.slug,
      name: data.name,
      status: data.status,
    },
  });
}
