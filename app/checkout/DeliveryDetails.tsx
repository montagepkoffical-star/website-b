"use client";

import type { ChangeEvent, InputHTMLAttributes, ReactNode } from "react";

type Props = { disabled: boolean; phoneInput: string; onPhoneChange: (event: ChangeEvent<HTMLInputElement>) => void; errors: Record<string, string> };
const provinces = ["Punjab", "Sindh", "Khyber Pakhtunkhwa", "Islamabad Capital Territory", "Balochistan", "Azad Kashmir", "Gilgit-Baltistan"];

export default function DeliveryDetails({ disabled, phoneInput, onPhoneChange, errors }: Props) {
  function field(name: string, title: string, props: InputHTMLAttributes<HTMLInputElement>, wide = false) {
    return <label className={wide ? "wide" : undefined} htmlFor={`checkout-${name}`}>
      <span className="checkout-field-label">{title}{props.required && <span aria-hidden="true"> *</span>}</span>
      <input {...props} id={`checkout-${name}`} name={name} disabled={disabled} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `error-${name}` : undefined} />
      {message(name)}
    </label>;
  }
  function message(name: string): ReactNode {
    return errors[name] ? <small className="checkout-field-error" id={`error-${name}`}>{errors[name]}</small> : null;
  }
  return <section className="checkout-delivery-card">
    <h2>Delivery details</h2>
    <div className="checkout-fields checkout-delivery-fields">
      {field("firstName", "First name", { autoComplete: "given-name", maxLength: 60, required: true })}
      {field("lastName", "Last name", { autoComplete: "family-name", maxLength: 59, required: true })}
      {field("email", "Email address", { type: "email", pattern: "[^\\s@]+@[^\\s@]+\\.[^\\s@]+", autoComplete: "email", maxLength: 254, required: true }, true)}
      <label className="wide" htmlFor="checkout-phone">
        <span className="checkout-field-label">Phone number <span aria-hidden="true">*</span></span>
        <div className="checkout-phone-group">
          <span className="checkout-phone-code">+92</span>
          <input id="checkout-phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" value={phoneInput} onChange={onPhoneChange} minLength={11} maxLength={14} pattern="3[0-9]{2}-[0-9]{7}" placeholder="313-9313848" required disabled={disabled} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "error-phone" : undefined} />
        </div>{message("phone")}
      </label>
      {field("street", "Street address", { autoComplete: "address-line1", maxLength: 200, required: true }, true)}
      {field("city", "City", { autoComplete: "address-level2", maxLength: 100, required: true })}
      <label htmlFor="checkout-province"><span className="checkout-field-label">Province <span aria-hidden="true">*</span></span>
        <select id="checkout-province" name="province" autoComplete="address-level1" required disabled={disabled} defaultValue="" aria-invalid={!!errors.province} aria-describedby={errors.province ? "error-province" : undefined}>
          <option value="" disabled>Select province</option>{provinces.map(value => <option key={value}>{value}</option>)}
        </select>{message("province")}
      </label>
      {field("postalCode", "Postal code (optional)", { autoComplete: "postal-code", maxLength: 30 }, true)}
      <input type="hidden" name="country" value="Pakistan" />
    </div>
  </section>;
}
