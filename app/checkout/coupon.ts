export type CouponCheck<T> = { ok: true; codes: string[]; quote: T } | { ok: false; message: string };

// Only successful server quotes may add a coupon to an order.
export async function checkCoupon<T>(lines: unknown[], accepted: string[], input: string, fetcher: typeof fetch = fetch): Promise<CouponCheck<T>> {
  const code = input.trim().toUpperCase();
  if (!code) return { ok: false, message: "Enter a coupon code." };
  if (accepted.includes(code)) return { ok: false, message: "This coupon is already applied." };
  if (accepted.length >= 2) return { ok: false, message: "Remove a coupon before adding another." };
  if (!/^(REVIEW20|SAVE15)-[A-F0-9]{6}$/.test(code)) return { ok: false, message: "Coupon is incorrect. You can still order." };
  try {
    const codes = [...accepted, code];
    const response = await fetcher("/api/checkout/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines, codes }), cache: "no-store" });
    const data = await response.json();
    if (!response.ok) return { ok: false, message: `${typeof data.message === "string" ? data.message : "Coupon is incorrect or unavailable."} You can still order.` };
    return { ok: true, codes, quote: data as T };
  } catch {
    return { ok: false, message: "Could not check this coupon. You can still order." };
  }
}
