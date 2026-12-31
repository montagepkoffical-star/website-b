export type QuantityBreak = { minimum: number; percentOff: number };

export const STORE_QUANTITY_BREAKS: QuantityBreak[] = [
  { minimum: 1, percentOff: 0 },
  { minimum: 2, percentOff: 10 },
  { minimum: 3, percentOff: 15 },
];

export function validBreaks(value: readonly QuantityBreak[] | undefined): QuantityBreak[] {
  if (!value?.length || value[0]?.minimum !== 1 || value[0]?.percentOff !== 0) return [];
  const sorted = [...value].sort((a, b) => a.minimum - b.minimum);
  if (sorted.some((tier, index) => !Number.isInteger(tier.minimum) || tier.minimum < 1 || tier.minimum > 99 || !Number.isInteger(tier.percentOff) || tier.percentOff < 0 || tier.percentOff >= 100 || (index > 0 && (tier.minimum === sorted[index - 1].minimum || tier.percentOff < sorted[index - 1].percentOff)))) return [];
  return sorted;
}

export function quantityQuote(baseMinor: number, quantity: number, breaks: readonly QuantityBreak[] | undefined, currency?: string) {
  const tiers = validBreaks(breaks);
  if (!Number.isSafeInteger(baseMinor) || baseMinor < 0 || !Number.isInteger(quantity) || quantity < 1 || !tiers.length) return null;
  const tier = [...tiers].reverse().find(item => quantity >= item.minimum)!;
  let totalMinor: number;
  let unitMinor: number;
  if (currency === "PKR" && tier.percentOff > 0) {
    // Round PKR bundle totals to the nearest whole rupee (100 minor units).
    totalMinor = Math.round(baseMinor * quantity * (100 - tier.percentOff) / 10000) * 100;
    unitMinor = Math.round(totalMinor / quantity);
  } else {
    // Round the discounted unit once to minor units, then multiply by quantity.
    unitMinor = Math.round(baseMinor * (100 - tier.percentOff) / 100);
    totalMinor = unitMinor * quantity;
  }
  return Number.isSafeInteger(totalMinor) ? { tier, unitMinor, totalMinor, regularMinor: baseMinor * quantity, savingsMinor: baseMinor * quantity - totalMinor } : null;
}
