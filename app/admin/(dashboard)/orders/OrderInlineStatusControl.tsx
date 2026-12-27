"use client";

import { Check, LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending confirmation", tone: "warning" },
  { value: "confirmed", label: "Approved (Confirmed)", tone: "info" },
  { value: "fulfilled", label: "Fulfilled (Delivered)", tone: "success" },
  { value: "cancelled", label: "Rejected (Cancelled)", tone: "danger" },
] as const;

function toneForStatus(status: string): string {
  return STATUS_OPTIONS.find((item) => item.value === status)?.tone ?? "neutral";
}

export default function OrderInlineStatusControl({
  orderId,
  orderNumber,
  currentStatus,
}: {
  orderId: string;
  orderNumber: number;
  currentStatus: string;
}) {
  const router = useRouter();
  const [savingTo, setSavingTo] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function applyStatus(nextStatus: string, confirmPrompt?: string) {
    if (nextStatus === currentStatus || savingTo) return;
    if (confirmPrompt && !window.confirm(confirmPrompt)) return;
    setSavingTo(nextStatus);
    setError("");
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus, expectedStatus: currentStatus }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new Error(body.message || "Update failed.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update order.");
    } finally {
      setSavingTo(null);
    }
  }

  const tone = toneForStatus(currentStatus);

  return (
    <div className="admin-inline-status">
      <div className="admin-inline-status-row">
        <div className="admin-select-wrap">
          <select
            aria-label={`Status for order #${orderNumber}`}
            className={`admin-status-select admin-status-select-${tone}`}
            value={currentStatus}
            disabled={savingTo !== null}
            onChange={(event) => {
              const next = event.target.value;
              const prompt =
                next === "confirmed"
                  ? `Approve & confirm Order #${orderNumber}? This marks the sale confirmed and queues Meta Purchase tracking.`
                  : next === "cancelled"
                    ? `Reject / cancel Order #${orderNumber}?`
                    : undefined;
              void applyStatus(next, prompt);
            }}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {currentStatus === "pending" && (
          <div className="admin-quick-actions" aria-label={`Quick actions for order #${orderNumber}`}>
            <button
              type="button"
              className="admin-quick-btn admin-quick-btn-approve"
              disabled={savingTo !== null}
              title="Approve & confirm order"
              onClick={() =>
                void applyStatus(
                  "confirmed",
                  `Approve & confirm Order #${orderNumber}? This marks the sale confirmed and queues Meta Purchase tracking.`,
                )
              }
            >
              {savingTo === "confirmed" ? (
                <LoaderCircle size={13} className="admin-spin" aria-hidden="true" />
              ) : (
                <Check size={13} aria-hidden="true" />
              )}
              Approve
            </button>
            <button
              type="button"
              className="admin-quick-btn admin-quick-btn-reject"
              disabled={savingTo !== null}
              title="Reject / cancel order"
              onClick={() =>
                void applyStatus("cancelled", `Reject / cancel Order #${orderNumber}?`)
              }
            >
              {savingTo === "cancelled" ? (
                <LoaderCircle size={13} className="admin-spin" aria-hidden="true" />
              ) : (
                <X size={13} aria-hidden="true" />
              )}
              Reject
            </button>
          </div>
        )}
      </div>

      {error && (
        <span className="admin-inline-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
