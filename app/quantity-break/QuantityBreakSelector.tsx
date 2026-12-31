"use client";

import type { QuantityBreak } from "./pricing";
import { quantityQuote, validBreaks } from "./pricing";
import { formatMoney } from "../product-hero/utils";

function tierHeadingLabel(minimum: number, lastMinimum: number | undefined): string {
  if (minimum === 1) return "Buy 1 — Single Pack";
  if (minimum === 2) return "Buy 2 — Recommended";
  if (minimum === 3) return "Buy 3 — Maximum Savings";
  return `Buy ${minimum}${minimum === lastMinimum && minimum > 1 ? " or more" : ""}`;
}

function pluralizePackUnit(unit: string | undefined, count: number): string {
  const clean = (unit || "unit").trim();
  if (count === 1) return clean;
  return clean.endsWith("s") ? clean : `${clean}s`;
}

export default function QuantityBreakSelector({
  breaks,
  priceMinor,
  currency,
  quantity,
  stock,
  packSize,
  packUnit,
  freeDelivery,
  onQuantityChange,
}: {
  breaks?: QuantityBreak[];
  priceMinor: number;
  currency: string;
  quantity: number;
  stock: number | null;
  packSize?: number;
  packUnit?: string;
  freeDelivery?: boolean;
  onQuantityChange: (quantity: number) => void;
}) {
  const tiers = validBreaks(breaks);
  if (!tiers.length) return null;
  const active = quantityQuote(priceMinor, quantity, tiers, currency)?.tier.minimum;
  const lastMinimum = tiers.at(-1)?.minimum;

  return (
    <fieldset className="quantity-breaks">
      <legend className="sr-only">Bundle and quantity offers</legend>
      {tiers.map(tier => {
        const quote = quantityQuote(priceMinor, tier.minimum, tiers, currency)!;
        const disabled = stock === null || stock < tier.minimum;
        const selected = active === tier.minimum;
        const label = tierHeadingLabel(tier.minimum, lastMinimum);
        const packCountLabel = `${tier.minimum} ${tier.minimum === 1 ? "pack" : "packs"}`;
        const totalUnits = packSize && packSize > 0 ? tier.minimum * packSize : undefined;
        const totalUnitsLabel =
          totalUnits !== undefined ? `${totalUnits} ${pluralizePackUnit(packUnit, totalUnits)}` : undefined;
        const metaParts = [packCountLabel, totalUnitsLabel, freeDelivery ? "Free delivery" : undefined].filter(Boolean);
        const savingsText = quote.savingsMinor > 0 ? `Save ${formatMoney(quote.savingsMinor, currency)}` : null;

        return (
          <label className="quantity-break-card" data-selected={selected ? "true" : "false"} key={tier.minimum}>
            <input
              type="radio"
              name="quantity-break"
              checked={selected}
              disabled={disabled}
              onChange={() => onQuantityChange(tier.minimum)}
              aria-label={`${label}${totalUnitsLabel ? `, ${totalUnitsLabel}` : ""}${tier.percentOff ? `, ${tier.percentOff}% OFF` : ""}${savingsText ? `, ${savingsText}` : ""}, ${formatMoney(quote.totalMinor, currency)}${freeDelivery ? ", Free delivery" : ""}${disabled ? ", unavailable for this quantity" : ""}`}
            />
            <span className="quantity-break-radio" aria-hidden="true" />
            <span className="quantity-break-middle">
              <span className="quantity-break-heading">
                <strong>{label}</strong>
                {tier.percentOff > 0 && <span className="quantity-break-pill">{tier.percentOff}% OFF</span>}
              </span>
              <small>{metaParts.join(" · ")}</small>
              {savingsText && <span className="quantity-break-savings">{savingsText}</span>}
              {disabled && <small>Unavailable for this quantity</small>}
            </span>
            <span className="quantity-break-prices">
              <strong>{formatMoney(quote.totalMinor, currency)}</strong>
              {quote.savingsMinor > 0 && <s>{formatMoney(quote.regularMinor, currency)}</s>}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
