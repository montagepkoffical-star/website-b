import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";
import { adminConfig, adminFetch } from "@/app/api/orders/supabase-admin";
import { UUID_PATTERN, revalidateCatalogPaths } from "@/lib/admin/product-payload";

const ALLOWED_TYPES: Record<string, { ext: string; mediaType: "image" | "video" }> = {
  "image/webp": { ext: "webp", mediaType: "image" },
  "image/png": { ext: "png", mediaType: "image" },
  "image/jpeg": { ext: "jpg", mediaType: "image" },
  "video/mp4": { ext: "mp4", mediaType: "video" },
  "video/webm": { ext: "webm", mediaType: "video" },
};
const MAX_DIRECT_BYTES = 10 * 1024 * 1024;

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

type MediaRecordInput = {
  storagePath: string;
  mimeType: string;
  mediaType: "image" | "video";
  sortOrder: number;
  isPrimary: boolean;
  replaceExistingImages: boolean;
  altText: string;
  width: number;
  height: number;
  durationSeconds: number | null;
};

async function insertProductMediaRecord(
  product: { id: string; slug: string; name: string },
  record: MediaRecordInput,
) {
  if (record.replaceExistingImages && record.mediaType === "image") {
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

  // Only images may act as storefront card thumbnail (is_primary = true)
  const effectivePrimary = record.mediaType === "image" && record.isPrimary;
  if (effectivePrimary) {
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
      media_type: record.mediaType,
      storage_bucket: "product-media",
      storage_path: record.storagePath,
      alt_text: record.altText.slice(0, 240),
      width: record.width,
      height: record.height,
      duration_seconds: record.mediaType === "video" ? record.durationSeconds : null,
      sort_order: record.sortOrder,
      is_primary: effectivePrimary,
      is_published: true,
      mime_type: record.mimeType,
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
  revalidateCatalogPaths([product.slug], product.id);
  return NextResponse.json({ media: inserted }, { status: 201 });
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

  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const jsonBody = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!jsonBody) {
      return NextResponse.json({ message: "Invalid JSON payload." }, { status: 400 });
    }
    const storagePath = String(jsonBody.storagePath ?? "").trim();
    const mimeType = String(jsonBody.mimeType ?? "").trim();
    const typeInfo = ALLOWED_TYPES[mimeType];
    if (!storagePath || storagePath.startsWith("/") || storagePath.includes("..") || !typeInfo) {
      return NextResponse.json({ message: "Invalid storage path or media type." }, { status: 400 });
    }
    const sortOrderRaw = Number(jsonBody.sortOrder ?? 0);
    const sortOrder = Number.isInteger(sortOrderRaw) && sortOrderRaw >= 0 ? sortOrderRaw : 0;
    const widthRaw = Number(jsonBody.width ?? 0);
    const heightRaw = Number(jsonBody.height ?? 0);
    const fallbackW = typeInfo.mediaType === "video" ? 1280 : 1080;
    const fallbackH = typeInfo.mediaType === "video" ? 720 : 1080;
    const durationRaw = Number(jsonBody.durationSeconds ?? 0);
    const durationSeconds =
      Number.isFinite(durationRaw) && durationRaw > 0 ? Number(durationRaw.toFixed(2)) : null;

    return insertProductMediaRecord(product, {
      storagePath,
      mimeType,
      mediaType: typeInfo.mediaType,
      sortOrder,
      isPrimary: jsonBody.isPrimary === true,
      replaceExistingImages: jsonBody.replaceExistingImages === true,
      altText: String(jsonBody.altText ?? "").trim() || product.name,
      width: Number.isInteger(widthRaw) && widthRaw > 0 ? widthRaw : fallbackW,
      height: Number.isInteger(heightRaw) && heightRaw > 0 ? heightRaw : fallbackH,
      durationSeconds,
    });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ message: "Missing file upload." }, { status: 400 });
  }

  const typeInfo = ALLOWED_TYPES[file.type];
  if (!typeInfo) {
    return NextResponse.json(
      { message: "Unsupported file type. Use WebP, PNG, JPEG, MP4, or WebM." },
      { status: 400 },
    );
  }
  if (file.size <= 0 || file.size > MAX_DIRECT_BYTES) {
    return NextResponse.json(
      { message: "Direct upload file must be between 1 byte and 10 MB." },
      { status: 400 },
    );
  }

  const replaceExistingImages = formData?.get("replaceExistingImages") === "true";
  const preserveName = formData?.get("preserveFilename") === "true";
  const sortOrderRaw = Number(formData?.get("sortOrder") ?? 0);
  const sortOrder = Number.isInteger(sortOrderRaw) && sortOrderRaw >= 0 ? sortOrderRaw : 0;
  const isPrimary = formData?.get("isPrimary") === "true";
  const altText = String(formData?.get("altText") ?? "").trim() || product.name;
  const widthRaw = Number(formData?.get("width") ?? 0);
  const heightRaw = Number(formData?.get("height") ?? 0);
  const fallbackW = typeInfo.mediaType === "video" ? 1280 : 1080;
  const fallbackH = typeInfo.mediaType === "video" ? 720 : 1080;
  const width = Number.isInteger(widthRaw) && widthRaw > 0 ? widthRaw : fallbackW;
  const height = Number.isInteger(heightRaw) && heightRaw > 0 ? heightRaw : fallbackH;
  const durationRaw = Number(formData?.get("durationSeconds") ?? 0);
  const durationSeconds =
    Number.isFinite(durationRaw) && durationRaw > 0 ? Number(durationRaw.toFixed(2)) : null;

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

  return insertProductMediaRecord(product, {
    storagePath,
    mimeType: file.type,
    mediaType: typeInfo.mediaType,
    sortOrder,
    isPrimary,
    replaceExistingImages,
    altText,
    width,
    height,
    durationSeconds,
  });
}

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

  const body = (await request.json().catch(() => null)) as {
    orderedMediaIds?: unknown;
    primaryImageId?: unknown;
  } | null;
  if (!body) {
    return NextResponse.json({ message: "Invalid JSON payload." }, { status: 400 });
  }

  const orderedMediaIds = Array.isArray(body.orderedMediaIds)
    ? body.orderedMediaIds.map((v) => String(v).trim()).filter((v) => UUID_PATTERN.test(v))
    : [];
  const primaryImageIdRaw =
    typeof body.primaryImageId === "string" && UUID_PATTERN.test(body.primaryImageId.trim())
      ? body.primaryImageId.trim()
      : null;

  const [productRes, mediaRes] = await Promise.all([
    adminFetch(`products?id=eq.${encodeURIComponent(id)}&select=id,slug&limit=1`),
    adminFetch(`product_media?product_id=eq.${encodeURIComponent(id)}&select=id,media_type,is_primary,sort_order&order=sort_order.asc`),
  ]);

  if (!productRes.ok || !mediaRes.ok) {
    return NextResponse.json({ message: "Could not load product media." }, { status: 503 });
  }
  const product = ((await productRes.json()) as { id: string; slug: string }[])[0];
  if (!product) {
    return NextResponse.json({ message: "Product not found." }, { status: 404 });
  }
  const existingMedia = (await mediaRes.json()) as {
    id: string;
    media_type: "image" | "video";
    is_primary: boolean;
    sort_order: number;
  }[];

  const byId = new Map(existingMedia.map((m) => [m.id, m]));
  const finalOrder = [
    ...orderedMediaIds.filter((mid) => byId.has(mid)),
    ...existingMedia.map((m) => m.id).filter((mid) => !orderedMediaIds.includes(mid)),
  ];

  // Validate chosen primary thumbnail is an image; otherwise fall back to existing or first image in order
  let chosenPrimaryId: string | null = null;
  if (primaryImageIdRaw && byId.get(primaryImageIdRaw)?.media_type === "image") {
    chosenPrimaryId = primaryImageIdRaw;
  } else {
    const firstOrderedImage = finalOrder.find((mid) => byId.get(mid)?.media_type === "image");
    const currentPrimary = existingMedia.find((m) => m.is_primary && m.media_type === "image");
    chosenPrimaryId = currentPrimary?.id ?? firstOrderedImage ?? null;
  }

  // 1. Clear any existing primary thumbnail first so media_primary_generic_idx never collides.
  const clearPrimaryRes = await adminFetch(
    `product_media?product_id=eq.${encodeURIComponent(id)}&is_primary=eq.true`,
    {
      method: "PATCH",
      body: JSON.stringify({ is_primary: false }),
    },
  );
  if (!clearPrimaryRes.ok) {
    const errText = await clearPrimaryRes.text().catch(() => "");
    return NextResponse.json(
      { message: `Could not clear previous thumbnail: ${errText.slice(0, 140)}` },
      { status: 503 },
    );
  }

  // 2. Persist sort_order across all media rows and verify every update succeeded.
  const orderResults = await Promise.all(
    finalOrder.map((mediaId, index) =>
      adminFetch(
        `product_media?id=eq.${encodeURIComponent(mediaId)}&product_id=eq.${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ sort_order: index }),
        },
      ),
    ),
  );
  const failedOrder = orderResults.find((res) => !res.ok);
  if (failedOrder) {
    const errText = await failedOrder.text().catch(() => "");
    return NextResponse.json(
      { message: `Could not save gallery order: ${errText.slice(0, 140)}` },
      { status: 503 },
    );
  }

  // 3. Set is_primary = true on the chosen thumbnail image after old primary is cleared.
  if (chosenPrimaryId) {
    const setPrimaryRes = await adminFetch(
      `product_media?id=eq.${encodeURIComponent(chosenPrimaryId)}&product_id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ is_primary: true }),
      },
    );
    if (!setPrimaryRes.ok) {
      const errText = await setPrimaryRes.text().catch(() => "");
      return NextResponse.json(
        { message: `Could not save storefront thumbnail: ${errText.slice(0, 140)}` },
        { status: 503 },
      );
    }
  }

  revalidateCatalogPaths([product.slug], id);
  return NextResponse.json({ ok: true, primaryImageId: chosenPrimaryId });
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

  revalidateCatalogPaths(product?.slug ? [product.slug] : [], id);

  return NextResponse.json({ ok: true });
}
