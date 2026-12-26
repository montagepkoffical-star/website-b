import type { QuantityBreak } from "./pricing";
import { quantityQuote, validBreaks } from "./pricing";
import { formatMoney } from "../product-hero/utils";

export default function QuantityBreakSelector({ breaks, priceMinor, currency, quantity, stock, onQuantityChange }: { breaks?: QuantityBreak[]; priceMinor: number; currency: string; quantity: number; stock: number | null; onQuantityChange: (quantity: number) => void }) {
  const tiers = validBreaks(breaks);
  if (!tiers.length) return null;
  const active = quantityQuote(priceMinor, quantity, tiers)?.tier.minimum;
  return <fieldset className="quantity-breaks"><legend className="sr-only">Purchase quantity</legend>{tiers.map(tier => {
    const quote = quantityQuote(priceMinor, tier.minimum, tiers)!;
    const disabled = stock === null || stock < tier.minimum;
    const selected = active === tier.minimum;
    return <label className="quantity-break-card" data-selected={selected} key={tier.minimum}>
      <input type="radio" name="quantity-break" checked={selected} disabled={disabled} onChange={() => onQuantityChange(selected ? quantity : tier.minimum)} aria-label={`Buy ${tier.minimum}${tier.minimum === tiers.at(-1)?.minimum && tier.minimum > 1 ? " or more" : ""}${tier.percentOff ? `, save ${tier.percentOff} percent` : ""}, ${formatMoney(quote.totalMinor, currency)} for ${tier.minimum} items${disabled ? ", unavailable for this quantity" : ""}`} />
      <span className="quantity-break-radio" aria-hidden /><span className="quantity-break-middle"><span className="quantity-break-heading"><strong>Buy {tier.minimum}{tier.minimum === tiers.at(-1)?.minimum && tier.minimum > 1 ? " or more" : ""}</strong>{tier.percentOff > 0 && <span className="quantity-break-pill">Save {tier.percentOff}%</span>}</span><small>{formatMoney(quote.unitMinor, currency)} each{tier.minimum === tiers.at(-1)?.minimum && tier.minimum > 1 ? ` · For ${tier.minimum} items` : ""}</small>{disabled && <small>Unavailable for this quantity</small>}</span>
      <span className="quantity-break-prices"><strong>{formatMoney(quote.totalMinor, currency)}</strong>{quote.savingsMinor > 0 && <s>{formatMoney(quote.regularMinor, currency)}</s>}</span>
    </label>;
  })}</fieldset>;
}
