"use client";

import { CalendarDays, Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { DatePreset } from "@/lib/admin/metrics";

const PRESETS: { id: DatePreset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "this_month", label: "This month" },
];

export default function DateRangePicker({
  preset,
  label,
  startDate,
  endDate,
  disabled,
  onSelect,
}: {
  preset: DatePreset;
  label: string;
  startDate: string;
  endDate: string;
  disabled?: boolean;
  onSelect: (next: { preset: DatePreset; from?: string; to?: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(startDate);
  const [to, setTo] = useState(endDate);
  const [error, setError] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function applyCustom() {
    if (!from || !to) {
      setError("Select both start and end dates.");
      return;
    }
    if (from > to) {
      setError("Start date must be on or before end date.");
      return;
    }
    setError("");
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
    onSelect({ preset: "custom", from, to });
  }

  return (
    <div className="admin-popover-wrap" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="admin-date-btn"
        aria-expanded={open}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => {
          if (!open) {
            setFrom(startDate);
            setTo(endDate);
            setError("");
          }
          setOpen((v) => !v);
        }}
      >
        <CalendarDays aria-hidden="true" />
        <span>{label}</span>
        <ChevronDown aria-hidden="true" />
      </button>

      {open && (
        <div className="admin-popover admin-date-popover" role="dialog" aria-label="Select date range">
          <div className="admin-date-presets" role="listbox" aria-label="Date presets">
            {PRESETS.map((item) => {
              const selected = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className="admin-date-preset"
                  onClick={() => {
                    setError("");
                    setOpen(false);
                    triggerRef.current?.focus({ preventScroll: true });
                    onSelect({ preset: item.id });
                  }}
                >
                  <span>{item.label}</span>
                  {selected && <Check size={15} aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <div className="admin-date-custom">
            <div className="admin-date-inputs">
              <label>
                From
                <input
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    setError("");
                  }}
                />
              </label>
              <label>
                To
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => {
                    setTo(e.target.value);
                    setError("");
                  }}
                />
              </label>
            </div>
            {error && (
              <p role="alert" style={{ margin: 0, fontSize: 12, color: "var(--admin-status-danger-fg)" }}>
                {error}
              </p>
            )}
            <button type="button" className="admin-btn-primary" style={{ minHeight: 36 }} onClick={applyCustom}>
              Apply custom range
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
