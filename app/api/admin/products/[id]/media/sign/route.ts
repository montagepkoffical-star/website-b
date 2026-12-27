import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin/auth";
import { adminConfig, adminFetch } from "@/app/api/orders/supabase-admin";
import { UUID_PATTERN } from "@/lib/admin/product-payload";

const ALLOWED_MEDIA_MIME: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

function buildStorageFilename(rawName: string, fallbackExt: string): string {
  const base = rawName
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "media"}-${Date.now().toString(36)}.${fallbackExt}`;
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

  const body = (await request.json().catch(() => null)) as {
    filename?: unknown;
    contentType?: unknown;
    fileSize?: unknown;
    preserveFilename?: unknown;
  } | null;

  const rawFilename = String(body?.filename ?? "").trim();
  const contentType = String(body?.contentType ?? "").trim();
  const fileSize = Number(body?.fileSize ?? 0);
  const ext = ALLOWED_MEDIA_MIME[contentType];
  if (!rawFilename || !ext) {
    return NextResponse.json(
      { message: "Unsupported file type. Use WebP, PNG, JPEG, MP4, or WebM." },
      { status: 400 },
    );
  }
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { message: "File must be between 1 byte and 50 MB." },
      { status: 400 },
    );
  }

  const productRes = await adminFetch(`products?id=eq.${encodeURIComponent(id)}&select=id,slug&limit=1`);
  if (!productRes.ok) {
    return NextResponse.json({ message: "Could not look up product." }, { status: 503 });
  }
  const product = ((await productRes.json()) as { id: string; slug: string }[])[0];
  if (!product) {
    return NextResponse.json({ message: "Product not found." }, { status: 404 });
  }

  const preserve = body?.preserveFilename === true;
  const cleanOriginal = rawFilename.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  const fileName =
    preserve && cleanOriginal.endsWith(`.${ext}`)
      ? cleanOriginal.slice(0, 120)
      : buildStorageFilename(rawFilename, ext);
  const storagePath = `hhc/${product.slug}/${fileName}`;

  const adminClient = createClient(config.base, config.key, {
    auth: { persistSession: false },
  });
  const { data, error } = await adminClient.storage
    .from("product-media")
    .createSignedUploadUrl(storagePath, { upsert: true });

  if (error || !data) {
    return NextResponse.json(
      { message: error?.message || "Could not create signed upload URL." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    signedUrl: data.signedUrl,
    token: data.token,
    storagePath: data.path,
  });
}
