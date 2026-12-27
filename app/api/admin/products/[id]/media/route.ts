import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";
import { adminConfig, adminFetch } from "@/app/api/orders/supabase-admin";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_TYPES: Record<string, { ext: string; mediaType: "image" | "video" }> = {
  "image/webp": { ext: "webp", mediaType: "image" },
  "image/png": { ext: "png", mediaType: "image" },
  "image/jpeg": { ext: "jpg", mediaType: "image" },
  "video/mp4": { ext: "mp4", mediaType: "video" },
};
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function sanitizeFilename(raw: string, fallbackExt: string): string {
  const base = raw
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "media"}-${Date.now().toString(36)}.${fallbackExt}`;
}

function stableFileName(raw: string, fallbackExt: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  if (clean && clean.endsWith(`.${fallbackExt}`)) return clean.slice(0, 120);
  return sanitizeFilename(raw, fallbackExt);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ message: "Invalid product ID." }, { status: 400 });
  }

  const config = adminConfig();
  if (!config) {
    return NextResponse.json({ message: "Storage service key is not configured." }, { status: 503 });
  }

  const productRes = await adminFetch(`products?id=eq.${encodeURIComponent(id)}&select=id,slug,name&limit=1`);
  if (!productRes.ok) {
    return NextResponse.json({ message: "Could not look up product." }, { status: 503 });
  }
  const product = ((await productRes.json()) as { id: string; slug: string; name: string }[])[0];
  if (!product) {
    return NextResponse.json({ message: "Product not found." }, { status: 404 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ message: "Missing file upload." }, { status: 400 });
  }

  const typeInfo = ALLOWED_TYPES[file.type];
  if (!typeInfo) {
    return NextResponse.json({ message: "Unsupported file type. Use WebP, PNG, JPEG, or MP4." }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ message: "File must be between 1 byte and 10 MB." }, { status: 400 });
  }

  const replaceExistingImages = formData?.get("replaceExistingImages") === "true";
  const preserveName = formData?.get("preserveFilename") === "true";
  const sortOrderRaw = Number(formData?.get("sortOrder") ?? 0);
  const sortOrder = Number.isInteger(sortOrderRaw) && sortOrderRaw >= 0 ? sortOrderRaw : 0;
  const isPrimary = formData?.get("isPrimary") === "true";
  const altTextRaw = String(formData?.get("altText") ?? "").trim();
  const altText = altTextRaw || product.name;
  const widthRaw = Number(formData?.get("width") ?? 0);
  const heightRaw = Number(formData?.get("height") ?? 0);
  const width = Number.isInteger(widthRaw) && widthRaw > 0 ? widthRaw : null;
  const height = Number.isInteger(heightRaw) && heightRaw > 0 ? heightRaw : null;

  const fileName = preserveName
    ? stableFileName(file.name, typeInfo.ext)
    : sanitizeFilename(file.name, typeInfo.ext);
  const storagePath = `hhc/${product.slug}/${fileName}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  const uploadResponse = await fetch(
    `${config.base}/storage/v1/object/product-media/${storagePath}`,
    {
      method: "POST",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "Content-Type": file.type,
        "x-upsert": "true",
      },
      body: bytes,
    },
  );

  if (!uploadResponse.ok) {
    const errText = await uploadResponse.text().catch(() => "");
    return NextResponse.json(
      { message: `Storage upload failed (${uploadResponse.status}): ${errText.slice(0, 140)}` },
      { status: 502 },
    );
  }

  if (replaceExistingImages && typeInfo.mediaType === "image") {
    await adminFetch(
      `product_media?product_id=eq.${encodeURIComponent(product.id)}&media_type=eq.image`,
      { method: "DELETE" },
    );
    await adminFetch(
      `product_media?product_id=eq.${encodeURIComponent(product.id)}&media_type=eq.video`,
      {
        method: "PATCH",
        body: JSON.stringify({ sort_order: 100, is_primary: false }),
      },
    );
  }

  if (isPrimary) {
    await adminFetch(
      `product_media?product_id=eq.${encodeURIComponent(product.id)}&is_primary=eq.true`,
      {
        method: "PATCH",
        body: JSON.stringify({ is_primary: false }),
      },
    );
  }

  const insertResponse = await adminFetch("product_media", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      id: randomUUID(),
      product_id: product.id,
      variant_id: null,
      media_type: typeInfo.mediaType,
      storage_bucket: "product-media",
      storage_path: storagePath,
      alt_text: altText.slice(0, 240),
      width,
      height,
      sort_order: sortOrder,
      is_primary: isPrimary,
      is_published: true,
      mime_type: file.type,
    }),
  });

  if (!insertResponse.ok) {
    const dbErr = await insertResponse.text().catch(() => "");
    return NextResponse.json(
      { message: `Database media insert failed: ${dbErr.slice(0, 140)}` },
      { status: 503 },
    );
  }

  const inserted = ((await insertResponse.json()) as Record<string, unknown>[])[0];

  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath(`/products/${product.slug}`);
  revalidatePath(`/admin/products/${product.id}`);

  return NextResponse.json({ media: inserted }, { status: 201 });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminForApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const mediaId = request.nextUrl.searchParams.get("mediaId") || "";
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(mediaId)) {
    return NextResponse.json({ message: "Invalid ID." }, { status: 400 });
  }

  const productRes = await adminFetch(`products?id=eq.${encodeURIComponent(id)}&select=slug&limit=1`);
  const product = productRes.ok ? ((await productRes.json()) as { slug: string }[])[0] : null;

  const delRes = await adminFetch(
    `product_media?id=eq.${encodeURIComponent(mediaId)}&product_id=eq.${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  if (!delRes.ok) {
    return NextResponse.json({ message: "Could not delete media row." }, { status: 503 });
  }

  revalidatePath("/products");
  if (product?.slug) revalidatePath(`/products/${product.slug}`);
  revalidatePath(`/admin/products/${id}`);

  return NextResponse.json({ ok: true });
}
