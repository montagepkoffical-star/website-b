import { revalidatePath, revalidateTag } from "next/cache";

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ALLOWED_PRODUCT_STATUSES = new Set(["active", "draft", "archived"] as const);

export type ProductStatus = "active" | "draft" | "archived";

export type ExtraDetailItem = {
  label: string;
  value: string;
};

export type ParsedProductInput = {
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  cardAttribute: string | null;
  brand: string | null;
  status: ProductStatus;
  isFeatured: boolean;
  priceMinor: number;
  compareAtMinor: number | null;
  sku: string;
  stockQuantity: number;
  availabilityStatus: "available" | "out_of_stock";
  categoryIds: string[];
  extraDetails: ExtraDetailItem[];
};

export function slugifyProductName(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/['’]+/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

export function generateDefaultSku(slug: string): string {
  const stem = slug.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 6) || "ITEM";
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MPK-${stem}-${suffix}`;
}

export function parseExtraDetails(raw: unknown): ExtraDetailItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ExtraDetailItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const label = String(record.label ?? "").trim().slice(0, 80);
    const value = String(record.value ?? "").trim().slice(0, 240);
    if (!label && !value) continue;
    items.push({
      label: label || "Detail",
      value,
    });
    if (items.length >= 20) break;
  }
  return items;
}

export function parseProductInput(
  body: unknown,
  mode: "create" | "update",
): { ok: true; data: ParsedProductInput } | { ok: false; message: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, message: "Invalid JSON request body." };
  }

  const input = body as Record<string, unknown>;
  const name = String(input.name ?? "").trim();
  if (!name || name.length > 160) {
    return { ok: false, message: "Product title must be between 1 and 160 characters." };
  }

  const rawSlug = String(input.slug ?? "").trim();
  const slug = rawSlug ? slugifyProductName(rawSlug) : slugifyProductName(name);
  if (!slug || !SLUG_PATTERN.test(slug)) {
    return {
      ok: false,
      message: "Product URL slug must use lowercase letters, numbers, and hyphens only.",
    };
  }

  const statusRaw = String(input.status ?? "active").trim().toLowerCase() as ProductStatus;
  if (!ALLOWED_PRODUCT_STATUSES.has(statusRaw)) {
    return { ok: false, message: "Invalid product status." };
  }

  const pricePkr = Number(input.pricePkr);
  if (!Number.isFinite(pricePkr) || pricePkr < 0 || pricePkr > 10_000_000) {
    return { ok: false, message: "Enter a valid price in PKR (0 or greater)." };
  }
  const priceMinor = Math.round(pricePkr * 100);

  let compareAtMinor: number | null = null;
  if (input.compareAtPkr !== null && input.compareAtPkr !== undefined && String(input.compareAtPkr).trim() !== "") {
    const compareAtPkr = Number(input.compareAtPkr);
    if (!Number.isFinite(compareAtPkr) || compareAtPkr < 0 || compareAtPkr > 10_000_000) {
      return { ok: false, message: "Compare-at price must be a valid PKR amount." };
    }
    const candidateMinor = Math.round(compareAtPkr * 100);
    if (candidateMinor <= priceMinor) {
      return {
        ok: false,
        message: "Compare-at price must be strictly higher than the selling price (or leave blank).",
      };
    }
    compareAtMinor = candidateMinor;
  }

  const stockRaw = Number(input.stockQuantity ?? 0);
  if (!Number.isInteger(stockRaw) || stockRaw < 0 || stockRaw > 1_000_000) {
    return { ok: false, message: "Stock quantity must be a whole number (0 or more)." };
  }

  const rawSku = String(input.sku ?? "").trim().slice(0, 64);
  const sku = rawSku || (mode === "create" ? generateDefaultSku(slug) : "");
  if (!sku) {
    return { ok: false, message: "SKU is required." };
  }

  const shortDescriptionRaw = String(input.shortDescription ?? "").trim().slice(0, 280);
  const descriptionRaw = String(input.description ?? "").trim().slice(0, 5000);
  const cardAttributeRaw = String(input.cardAttribute ?? "").trim().slice(0, 80);
  const brandRaw = String(input.brand ?? "").trim().slice(0, 80);

  const categoryIds = Array.isArray(input.categoryIds)
    ? [...new Set(input.categoryIds.map((v) => String(v).trim()).filter((v) => UUID_PATTERN.test(v)))]
    : [];

  return {
    ok: true,
    data: {
      name,
      slug,
      shortDescription: shortDescriptionRaw || null,
      description: descriptionRaw || null,
      cardAttribute: cardAttributeRaw || null,
      brand: brandRaw || null,
      status: statusRaw,
      isFeatured: Boolean(input.isFeatured),
      priceMinor,
      compareAtMinor,
      sku,
      stockQuantity: stockRaw,
      availabilityStatus: stockRaw > 0 ? "available" : "out_of_stock",
      categoryIds,
      extraDetails: parseExtraDetails(input.extraDetails),
    },
  };
}

export function revalidateCatalogPaths(slugs: string[], productId?: string) {
  revalidateTag("catalog", { expire: 0 });
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/categories");
  revalidatePath("/admin");
  revalidatePath("/admin/products");
  if (productId) revalidatePath(`/admin/products/${productId}`);
  for (const slug of new Set(slugs.filter(Boolean))) {
    revalidatePath(`/products/${slug}`);
  }
}
