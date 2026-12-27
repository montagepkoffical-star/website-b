"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle, Truck, XCircle } from "lucide-react";

export default function OrderStatusActions({
  orderId,
  currentStatus,
}: {
  orderId: string;
  currentStatus: string;
}) {
  const router = useRouter();
  const [pendingTarget, setPendingTarget] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function changeStatus(nextStatus: string, confirmLabel?: string) {
    if (confirmLabel && !window.confirm(confirmLabel)) return;
    setPendingTarget(nextStatus);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus, expectedStatus: currentStatus }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.message || "Update failed.");
      setMessage(`Order status updated to ${body.status}.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update order status.");
    } finally {
      setPendingTarget(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {error && (
        <div className="admin-alert admin-alert-danger" role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="admin-alert" role="status" style={{ background: "var(--admin-status-success-bg)", color: "var(--admin-status-success-fg)" }}>
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {currentStatus === "pending" && (
          <button
            type="button"
            className="admin-btn-primary"
            disabled={pendingTarget !== null}
            onClick={() =>
              void changeStatus(
                "confirmed",
                "Approve & confirm this order as an accepted sale? This records confirmation and queues Meta Purchase tracking.",
              )
            }
          >
            {pendingTarget === "confirmed" ? (
              <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={15} aria-hidden="true" />
            )}
            Approve &amp; confirm
          </button>
        )}
        {currentStatus === "confirmed" && (
          <button
            type="button"
            className="admin-btn-primary"
            disabled={pendingTarget !== null}
            onClick={() => void changeStatus("fulfilled")}
          >
            {pendingTarget === "fulfilled" ? (
              <LoaderCircle size={15} aria-hidden="true" />
            ) : (
              <Truck size={15} aria-hidden="true" />
            )}
            Mark fulfilled
          </button>
        )}
        {currentStatus !== "cancelled" && currentStatus !== "fulfilled" && (
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={pendingTarget !== null}
            onClick={() =>
              void changeStatus("cancelled", "Cancel this order? This action marks the order cancelled.")
            }
          >
            {pendingTarget === "cancelled" ? (
              <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
            ) : (
              <XCircle size={15} aria-hidden="true" />
            )}
            Reject / cancel
          </button>
        )}
      </div>
    </div>
  );
}
