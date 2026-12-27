import type { QuantityBreak } from "../quantity-break/pricing";
export type ProductMedia = { id: string; src: string; alt: string; width: number; height: number; mediaType?: "image" | "video"; poster?: string; variantId?: string };
export type ProductOption = { id: string; label: string; values: { id: string; label: string; swatch?: string }[] };
export type ProductVariant = { id: string; sku: string; choices: Record<string, string>; priceMinor: number; compareAtMinor?: number; stock: number | null; mediaIds: string[] };
export type ProductExtraDetail = { label: string; value: string };
export type ProductHeroData = {
  id: string; name: string; currency: string; description?: string; brand?: string;
  extraDetails?: ProductExtraDetail[];
  breadcrumbs?: { label: string; href?: string }[];
  media: ProductMedia[]; options: ProductOption[]; variants: ProductVariant[];
  highlights?: { label: string; icon: "cold" | "hot" | "leaf" }[];
  services?: { label: string; detail?: string; href?: string; icon: "delivery" | "returns" | "payment" }[];
  rating?: { average: number; count: number; href?: string };
  whatsappPhone?: string; canonicalUrl?: string;
  quantityBreaks?: QuantityBreak[];
};
