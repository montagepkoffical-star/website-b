import "server-only";
import type { QuantityBreak } from "./pricing";

// Isolated local preview only. No published store discount configuration exists.
export function demoBreaksForSlug(slug: string): QuantityBreak[] | undefined {
  if (process.env.QUANTITY_BREAK_PREVIEW !== "1" || process.env.SUPABASE_URL !== "http://127.0.0.1:56321") return undefined;
  return slug === "demo-curated-lunch-container" ? [{ minimum: 1, percentOff: 0 }, { minimum: 2, percentOff: 10 }, { minimum: 3, percentOff: 20 }] : undefined;
}
