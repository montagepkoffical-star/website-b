import type { ProductHeroData } from "./types";

// Illustrative interface fixture. Never used in a production build.
export const previewProduct: ProductHeroData = {
  id: "preview-bottle", name: "Preview stainless steel bottle", currency: "EUR",
  description: "A product preview for reviewing layout and selection controls. Product photography, specifications and store policies have not been supplied.",
  breadcrumbs: [{ label: "Product preview" }], media: [],
  options: [
    { id: "size", label: "Size", values: [{ id: "large", label: "850 ml" }, { id: "medium", label: "630 ml" }, { id: "small", label: "510 ml" }] },
    { id: "color", label: "Color", values: [{ id: "teal", label: "Ocean Teal", swatch: "#4DA0A9" }, { id: "lime", label: "Lime", swatch: "#CBDC82" }, { id: "pink", label: "Pink", swatch: "#E4A8CA" }] },
  ],
  variants: [
    { id: "large-teal", sku: "PREVIEW-LARGE-TEAL", choices: { size: "large", color: "teal" }, priceMinor: 2199, compareAtMinor: 2699, stock: 7, mediaIds: [] },
    { id: "medium-teal", sku: "PREVIEW-MEDIUM-TEAL", choices: { size: "medium", color: "teal" }, priceMinor: 1999, stock: 4, mediaIds: [] },
    { id: "small-teal", sku: "PREVIEW-SMALL-TEAL", choices: { size: "small", color: "teal" }, priceMinor: 1799, stock: 0, mediaIds: [] },
    { id: "large-lime", sku: "PREVIEW-LARGE-LIME", choices: { size: "large", color: "lime" }, priceMinor: 2199, stock: 2, mediaIds: [] },
    { id: "large-pink", sku: "PREVIEW-LARGE-PINK", choices: { size: "large", color: "pink" }, priceMinor: 2199, stock: 3, mediaIds: [] },
  ],
};
