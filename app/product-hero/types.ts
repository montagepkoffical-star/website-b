import type { QuantityBreak } from "../quantity-break/pricing";
export type ProductMedia = { id: string; src: string; alt: string; width: number; height: number; mediaType?: "image" | "video"; poster?: string; variantId?: string | null; isPrimary?: boolean };
export type ProductOption = { id: string; key?: string; label: string; values: { id: string; valueKey?: string; label: string; swatch?: string }[] };
export type ProductExtraDetail = { label: string; value: string };
export type ProductVariant = {
  id: string; sku: string; title?: string; subtitle?: string; badgeText?: string;
  packSize?: number; packUnit?: string; isDefault?: boolean; freeDelivery?: boolean;
  specifications?: ProductExtraDetail[];
  choices: Record<string, string>; priceMinor: number; compareAtMinor?: number; stock: number | null; mediaIds: string[];
};
export type ProductHeroData = {
  id: string; name: string; currency: string; description?: string; brand?: string;
  seoTitle?: string; seoDescription?: string; freeDelivery?: boolean; shippingSummary?: string;
  extraDetails?: ProductExtraDetail[];
  breadcrumbs?: { label: string; href?: string }[];
  media: ProductMedia[]; options: ProductOption[]; variants: ProductVariant[];
  highlights?: { label: string; icon: "cold" | "hot" | "leaf" }[];
  services?: { label: string; detail?: string; href?: string; icon: "delivery" | "returns" | "payment" }[];
  rating?: { average: number; count: number; href?: string };
  whatsappPhone?: string; canonicalUrl?: string;
  quantityBreaks?: QuantityBreak[];
};
