import type { ProductHeroData, ProductVariant } from "./types";

export function resolveVariant(product: ProductHeroData, choices: Record<string, string>): ProductVariant | undefined {
  if (product.options.some(option => !choices[option.id])) return undefined;
  return product.variants.find(variant => product.options.every(option => variant.choices[option.id] === choices[option.id]));
}
export function formatMoney(minor: number, currency: string): string {
  const wholeRupees = currency === "PKR";
  return new Intl.NumberFormat(wholeRupees ? "en-PK" : undefined, {
    style: "currency", currency,
    ...(wholeRupees ? { currencyDisplay: "code" as const, minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}),
  }).format(minor / 100);
}
export function discountPercent(priceMinor: number, compareAtMinor?: number): number | undefined {
  return compareAtMinor && compareAtMinor > priceMinor ? Math.round((1 - priceMinor / compareAtMinor) * 100) : undefined;
}
export function whatsappUrl(phone: string, message: string): string | undefined {
  const normalized = phone.replace(/^\+/, "");
  return /^[1-9]\d{7,14}$/.test(normalized) ? `https://wa.me/${normalized}?text=${encodeURIComponent(message)}` : undefined;
}
