"use client";
import type { ProductHeroData, ProductVariant } from "./types";
import { formatMoney } from "./utils";

function pluralizeUnit(unit?: string): string {
  const clean = (unit || "unit").trim();
  return clean.endsWith("s") ? clean : `${clean}s`;
}

function findVariantForOptionValue(
  product: ProductHeroData,
  optionId: string,
  valueId: string,
  choices: Record<string, string>,
): ProductVariant | undefined {
  return (
    product.variants.find(
      variant =>
        variant.choices[optionId] === valueId &&
        product.options.every(other => other.id === optionId || !choices[other.id] || variant.choices[other.id] === choices[other.id]),
    ) ?? product.variants.find(variant => variant.choices[optionId] === valueId)
  );
}

export default function ProductOptions({
  product,
  choices,
  onChoice,
  error,
  scope,
  loading = false,
}: {
  product: ProductHeroData;
  choices: Record<string, string>;
  onChoice: (optionId: string, valueId: string) => void;
  error?: string;
  scope: string;
  loading?: boolean;
}) {
  return (
    <div className="options">
      {product.options.map(option => {
        const selected = option.values.find(value => value.id === choices[option.id]);
        const hasSwatches = option.values.some(value => value.swatch);
        const hasPackCards =
          !hasSwatches &&
          option.values.some(value => {
            const variant = findVariantForOptionValue(product, option.id, value.id, choices);
            return Boolean(variant && (variant.packSize || variant.subtitle || variant.badgeText));
          });

        if (hasPackCards) {
          const packVariants = option.values
            .map(value => findVariantForOptionValue(product, option.id, value.id, choices))
            .filter((variant): variant is ProductVariant => Boolean(variant?.packSize && variant.packSize > 0));
          const packBaseline = packVariants.reduce<ProductVariant | undefined>(
            (smallest, current) => (!smallest || current.packSize! < smallest.packSize! ? current : smallest),
            undefined,
          );
          const packComparisonTarget = packBaseline
            ? packVariants.reduce<ProductVariant | undefined>((largest, current) => {
                if (current.id === packBaseline.id || current.packSize! <= packBaseline.packSize!) return largest;
                return !largest || current.packSize! > largest.packSize! ? current : largest;
              }, undefined)
            : undefined;
          const comparisonExtraMinor =
            packBaseline && packComparisonTarget ? packComparisonTarget.priceMinor - packBaseline.priceMinor : 0;
          const comparisonRatio =
            packBaseline?.packSize && packComparisonTarget?.packSize
              ? packComparisonTarget.packSize / packBaseline.packSize
              : 0;
          const comparisonRatioLabel =
            comparisonRatio > 0
              ? Number.isInteger(comparisonRatio)
                ? String(comparisonRatio)
                : comparisonRatio.toFixed(1)
              : "";
          const comparisonUnit = packComparisonTarget?.packUnit || packBaseline?.packUnit || "unit";
          const comparisonNote =
            comparisonExtraMinor > 0 && comparisonRatioLabel
              ? `${comparisonRatioLabel}× ${pluralizeUnit(comparisonUnit)} for ${formatMoney(comparisonExtraMinor, product.currency)} more`
              : null;

          return (
            <fieldset
              className="option-group variant-cards"
              key={option.id}
              aria-describedby={error && !selected ? "selection-error" : undefined}
              data-loading={loading ? "true" : undefined}
            >
              <legend className="option-label">{option.label}</legend>
              <div className="variant-card-grid">
                {option.values.map(value => {
                  const variant = findVariantForOptionValue(product, option.id, value.id, choices);
                  const possible = product.variants.some(
                    item =>
                      item.choices[option.id] === value.id &&
                      product.options.every(other => other.id === option.id || !choices[other.id] || item.choices[other.id] === choices[other.id]),
                  );
                  const isSelected = choices[option.id] === value.id;
                  const outOfStock = Boolean(variant && variant.stock !== null && variant.stock <= 0);
                  const isDisabled = !possible || loading;
                  const unitLabel = variant?.packUnit || "unit";
                  const perUnitMinor =
                    variant?.packSize && variant.packSize > 0 ? Math.round(variant.priceMinor / variant.packSize) : undefined;

                  return (
                    <label
                      key={value.id}
                      className="variant-card"
                      data-selected={isSelected ? "true" : "false"}
                      data-out-of-stock={outOfStock ? "true" : "false"}
                      data-disabled={!possible ? "true" : undefined}
                      data-loading={loading ? "true" : undefined}
                    >
                      <input
                        type="radio"
                        name={`${scope}-${option.id}`}
                        value={value.id}
                        checked={isSelected}
                        disabled={isDisabled}
                        onChange={() => onChoice(option.id, value.id)}
                      />
                      <div className="variant-card-top">
                        <span className="variant-card-radio" aria-hidden="true" />
                        {variant?.badgeText && <span className="variant-card-badge">{variant.badgeText}</span>}
                      </div>

                      <div className="variant-card-body">
                        <strong className="variant-card-title">{variant?.title || value.label}</strong>
                        {variant && (
                          <div className="variant-card-price-row">
                            <strong className="variant-card-price">{formatMoney(variant.priceMinor, product.currency)}</strong>
                            {variant.compareAtMinor && variant.compareAtMinor > variant.priceMinor && (
                              <s className="variant-card-compare">{formatMoney(variant.compareAtMinor, product.currency)}</s>
                            )}
                          </div>
                        )}
                        {perUnitMinor !== undefined && (
                          <span className="variant-card-unit">
                            {formatMoney(perUnitMinor, product.currency)}/{unitLabel}
                          </span>
                        )}
                        {outOfStock && <span className="variant-card-stock">Out of stock</span>}
                      </div>
                    </label>
                  );
                })}
              </div>
              {comparisonNote && <p className="variant-comparison">{comparisonNote}</p>}
            </fieldset>
          );
        }

        return (
          <fieldset className="option-group" key={option.id} aria-describedby={error && !selected ? "selection-error" : undefined}>
            <legend className="option-label">
              {option.label}
              {selected ? <span className="option-selected">: {selected.label}</span> : null}
            </legend>
            <div className={hasSwatches ? "swatch-list" : "option-list"}>
              {option.values.map(value => {
                const possible = product.variants.some(
                  variant =>
                    variant.choices[option.id] === value.id &&
                    product.options.every(other => other.id === option.id || !choices[other.id] || variant.choices[other.id] === choices[other.id]),
                );
                const swatch = value.swatch && /^#[0-9a-fA-F]{6}$/.test(value.swatch) ? value.swatch : undefined;
                return (
                  <label
                    key={value.id}
                    className={swatch ? "swatch-option" : "option-button"}
                    data-selected={choices[option.id] === value.id}
                    data-unavailable={!possible}
                  >
                    <input
                      type="radio"
                      name={`${scope}-${option.id}`}
                      value={value.id}
                      checked={choices[option.id] === value.id}
                      disabled={!possible}
                      onChange={() => onChoice(option.id, value.id)}
                    />
                    {swatch ? (
                      <>
                        <span className="swatch-color" style={{ "--semantic-product-swatch-bg": swatch } as React.CSSProperties} />
                        <span className="sr-only">{value.label}</span>
                      </>
                    ) : (
                      value.label
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
