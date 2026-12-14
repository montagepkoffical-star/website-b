"use client";
import type { ProductHeroData } from "./types";

export default function ProductOptions({ product, choices, onChoice, error, scope }: { product: ProductHeroData; choices: Record<string, string>; onChoice: (optionId: string, valueId: string) => void; error?: string; scope: string }) {
  return <div className="options">{product.options.map(option => {
    const selected = option.values.find(value => value.id === choices[option.id]);
    return <fieldset className="option-group" key={option.id} aria-describedby={error && !selected ? "selection-error" : undefined}>
      <legend className="option-label">{option.label}{selected ? <span className="option-selected">: {selected.label}</span> : null}</legend>
      <div className={option.values.some(value => value.swatch) ? "swatch-list" : "option-list"}>{option.values.map(value => {
        const possible = product.variants.some(variant => variant.choices[option.id] === value.id && product.options.every(other => other.id === option.id || !choices[other.id] || variant.choices[other.id] === choices[other.id]));
        const swatch = value.swatch && /^#[0-9a-fA-F]{6}$/.test(value.swatch) ? value.swatch : undefined;
        return <label key={value.id} className={swatch ? "swatch-option" : "option-button"} data-selected={choices[option.id] === value.id} data-unavailable={!possible}>
          <input type="radio" name={`${scope}-${option.id}`} value={value.id} checked={choices[option.id] === value.id} disabled={!possible} onChange={() => onChoice(option.id, value.id)} />
          {swatch ? <><span className="swatch-color" style={{ "--semantic-product-swatch-bg": swatch } as React.CSSProperties} /><span className="sr-only">{value.label}</span></> : value.label}
        </label>;
      })}</div>
    </fieldset>;
  })}</div>;
}
