import { notFound } from "next/navigation";
import { QuickAddButton, type QuickAddState } from "../QuickAdd";
import QuickAdd from "../QuickAdd";
import { previewProduct } from "../product-hero/preview-data";

const cases: { name: string; state: QuickAddState; className?: string; message?: string; quantity?: number }[] = [
  { name: "01 Idle", state: "idle" }, { name: "02 Hover", state: "idle", className: "fixture-hover" },
  { name: "03 Pressed", state: "idle", className: "fixture-pressed" }, { name: "04 Keyboard focus", state: "idle", className: "fixture-focus" },
  { name: "05 Loading", state: "loading" }, { name: "06 Success", state: "success" },
  { name: "07 In cart", state: "in-cart", quantity: 1 }, { name: "08 Error", state: "error" },
  { name: "09 Sold out", state: "sold-out" }, { name: "10 Select options", state: "requires-options" },
  { name: "11 Reconciling", state: "reconciling" }, { name: "12 Quantity limit", state: "quantity-limit" },
];
export default function QuickAddReview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <main className="quick-add-review"><h1>Quick Add states</h1><p>Development fixtures using the production button component. These do not mutate the cart.</p>
    <div className="quick-add-review-grid">{cases.map(item => <section key={item.name} className={item.className}><h2>{item.name}</h2><QuickAddButton state={item.state} message={item.message} quantity={item.quantity} /></section>)}</div>
    <section className="quick-add-picker-fixture"><h2>Variant picker fixture</h2><p>Illustrative data. Confirm is expected to be rejected by the real validation API.</p><QuickAdd initialProduct={previewProduct} item={{ id: previewProduct.id, slug: "preview-bottle", name: previewProduct.name, currency: previewProduct.currency, priceMinor: 2199, action: "options" }} /></section>
  </main>;
}
