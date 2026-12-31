import type { ProductHeroData, ProductVariant } from "./types";

export function resolveVariant(product: ProductHeroData, choices: Record<string, string>): ProductVariant | undefined {
  if (product.options.some(option => !choices[option.id])) return undefined;
  return product.variants.find(variant => product.options.every(option => variant.choices[option.id] === choices[option.id]));
}
export function formatMoney(minor: number, currency: string): string {
  const wholeRupees = currency === "PKR";
  return new Intl.NumberFormat(wholeRupees ? "en-PK" : undefined, {
    style: "currency", currency,
    ...(wholeRupees
      ? { currencyDisplay: "code" as const, minimumFractionDigits: minor % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 }
      : {}),
  }).format(minor / 100);
}
export function discountPercent(priceMinor: number, compareAtMinor?: number): number | undefined {
  return compareAtMinor && compareAtMinor > priceMinor ? Math.round((1 - priceMinor / compareAtMinor) * 100) : undefined;
}
export type DescriptionListItem = { label?: string; text: string };
export type DescriptionBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: DescriptionListItem[] };

export function parseDescriptionBlocks(description?: string | null): DescriptionBlock[] {
  const trimmed = description?.trim();
  if (!trimmed) return [];
  const rawBlocks: ({ type: "paragraph"; lines: string[] } | { type: "list"; items: DescriptionListItem[] })[] = [];
  let paragraphLines: string[] = [];
  let listItems: DescriptionListItem[] = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    rawBlocks.push({ type: "paragraph", lines: paragraphLines });
    paragraphLines = [];
  };
  const flushList = () => {
    if (!listItems.length) return;
    rawBlocks.push({ type: "list", items: listItems });
    listItems = [];
  };

  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    const bulletMatch = line.match(/^(?:[-•*])\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      const itemContent = bulletMatch[1].trim();
      const labelMatch = itemContent.match(/^([^:]{1,40}):\s+(.+)$/);
      listItems.push(labelMatch ? { label: labelMatch[1].trim(), text: labelMatch[2].trim() } : { text: itemContent });
      continue;
    }
    flushList();
    paragraphLines.push(line);
  }
  flushParagraph();
  flushList();

  return rawBlocks.map((block, index) => {
    if (block.type === "list") return block;
    const text = block.lines.join(" ");
    if (block.lines.length === 1 && text.length <= 40 && !/[.!?]$/.test(text) && index < rawBlocks.length - 1) {
      return { type: "heading", text: text.replace(/:$/, "") };
    }
    return { type: "paragraph", text };
  });
}

export function sanitizeWhatsappUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "api.whatsapp.com" || parsed.hostname === "wa.me")
    ) {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}
export function whatsappUrl(phoneOrUrl: string, message: string): string | undefined {
  const direct = sanitizeWhatsappUrl(phoneOrUrl);
  if (direct) return direct;
  const normalized = phoneOrUrl.replace(/^\+/, "");
  return /^[1-9]\d{7,14}$/.test(normalized) ? `https://wa.me/${normalized}?text=${encodeURIComponent(message)}` : undefined;
}
