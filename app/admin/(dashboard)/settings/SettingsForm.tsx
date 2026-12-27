"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";

export default function SettingsForm({ initialThreshold }: { initialThreshold: number }) {
  const router = useRouter();
  const [threshold, setThreshold] = useState(String(initialThreshold));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const numeric = Number(threshold);
    if (!Number.isInteger(numeric) || numeric < 0 || numeric > 1000) {
      setError("Enter a whole number between 0 and 1000.");
      return;
    }
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lowStockThreshold: numeric }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.message || "Save failed.");
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 360 }}>
      {error && (
        <div className="admin-alert admin-alert-danger" role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {saved && (
        <div className="admin-alert" role="status" style={{ background: "var(--admin-status-success-bg)", color: "var(--admin-status-success-fg)" }}>
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>Low-stock threshold updated.</span>
        </div>
      )}
      <div className="admin-field">
        <label htmlFor="low-stock-threshold">Low-stock alert threshold (units)</label>
        <input
          id="low-stock-threshold"
          type="number"
          min={0}
          max={1000}
          step={1}
          value={threshold}
          onChange={(e) => {
            setThreshold(e.target.value);
            setSaved(false);
          }}
        />
      </div>
      <button type="submit" className="admin-btn-primary" disabled={saving} style={{ alignSelf: "flex-start" }}>
        {saving ? (
          <>
            <LoaderCircle size={15} aria-hidden="true" />
            Saving…
          </>
        ) : (
          "Save threshold"
        )}
      </button>
    </form>
  );
}
