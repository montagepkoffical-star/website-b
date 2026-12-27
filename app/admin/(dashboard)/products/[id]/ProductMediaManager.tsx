"use client";

import { CheckCircle2, CircleAlert, LoaderCircle, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type MediaItem = {
  id: string;
  media_type: string;
  storage_bucket: string | null;
  storage_path: string | null;
  external_url: string | null;
  alt_text: string | null;
  width: number | null;
  height: number | null;
  sort_order: number;
  is_primary: boolean;
  mime_type: string | null;
};

async function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/")) return null;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export default function ProductMediaManager({
  productId,
  productName,
  supabaseUrl,
  initialMedia,
}: {
  productId: string;
  productName: string;
  supabaseUrl: string;
  initialMedia: MediaItem[];
}) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function handleUpload(event: React.FormEvent) {
    event.preventDefault();
    if (!files.length || uploading) return;
    setUploading(true);
    setError("");
    setStatus("");

    try {
      const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name));
      const baseOrder = replaceExisting
        ? 0
        : initialMedia.reduce((max, item) => Math.max(max, item.sort_order + 1), 0);

      for (let i = 0; i < sorted.length; i++) {
        const file = sorted[i];
        setStatus(`Uploading ${i + 1} of ${sorted.length}: ${file.name}…`);
        const dims = await readImageDimensions(file);
        const body = new FormData();
        body.append("file", file);
        body.append("sortOrder", String(baseOrder + i));
        body.append("isPrimary", String((replaceExisting || initialMedia.length === 0) && i === 0));
        body.append("preserveFilename", "true");
        body.append("altText", productName);
        if (replaceExisting && i === 0) {
          body.append("replaceExistingImages", "true");
        }
        if (dims) {
          body.append("width", String(dims.width));
          body.append("height", String(dims.height));
        }

        const res = await fetch(`/api/admin/products/${productId}/media`, {
          method: "POST",
          body,
        });
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        if (!res.ok) throw new Error(data.message || `Failed uploading ${file.name}`);
      }

      setFiles([]);
      setStatus(`Uploaded ${sorted.length} file${sorted.length === 1 ? "" : "s"} to Supabase.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(mediaId: string) {
    if (deletingId || !window.confirm("Remove this media item from the product?")) return;
    setDeletingId(mediaId);
    setError("");
    try {
      const res = await fetch(
        `/api/admin/products/${productId}/media?mediaId=${encodeURIComponent(mediaId)}`,
        { method: "DELETE" },
      );
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message || "Delete failed.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete media.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <form onSubmit={(e) => void handleUpload(e)} className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="admin-card-head">
          <h2 className="admin-card-title">Upload product media</h2>
          <span className="admin-pill admin-pill-neutral">WebP / PNG / JPEG / MP4</span>
        </div>

        <input
          type="file"
          multiple
          accept="image/webp,image/png,image/jpeg,video/mp4"
          disabled={uploading}
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        />

        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={replaceExisting}
            disabled={uploading}
            onChange={(e) => setReplaceExisting(e.target.checked)}
          />
          Replace existing product images (keeps videos)
        </label>

        {error && (
          <div className="admin-alert admin-alert-danger" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        {status && (
          <div
            className="admin-alert"
            role="status"
            style={{ background: "var(--admin-status-success-bg)", color: "var(--admin-status-success-fg)" }}
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{status}</span>
          </div>
        )}

        <div>
          <button
            type="submit"
            className="admin-btn-primary"
            disabled={!files.length || uploading}
          >
            {uploading ? (
              <LoaderCircle size={15} className="admin-spin" aria-hidden="true" />
            ) : (
              <Upload size={15} aria-hidden="true" />
            )}
            {uploading ? "Uploading…" : `Upload ${files.length || ""} file${files.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </form>

      <section className="admin-card">
        <div className="admin-card-head">
          <h2 className="admin-card-title">Current media ({initialMedia.length})</h2>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
          {initialMedia.map((item) => {
            const url =
              item.external_url ||
              (item.storage_bucket && item.storage_path
                ? `${supabaseUrl}/storage/v1/object/public/${item.storage_bucket}/${item.storage_path}`
                : "");
            return (
              <div
                key={item.id}
                style={{
                  border: "1px solid var(--admin-border)",
                  borderRadius: "var(--admin-radius-md)",
                  padding: 10,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  background: "var(--admin-bg)",
                }}
              >
                <div style={{ aspectRatio: "1 / 1", borderRadius: 6, overflow: "hidden", background: "#fff", display: "grid", placeItems: "center" }}>
                  {item.media_type === "video" ? (
                    <video src={url} controls style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt={item.alt_text || productName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  )}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, fontSize: 12 }}>
                  <span>
                    #{item.sort_order + 1} · {item.is_primary ? "Primary" : item.media_type}
                  </span>
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    style={{ minHeight: 28, padding: "0 8px" }}
                    disabled={deletingId === item.id}
                    onClick={() => void handleDelete(item.id)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
                <small style={{ color: "var(--admin-muted-fg)", wordBreak: "break-all", fontSize: 11 }}>
                  {item.storage_path?.split("/").at(-1) || item.mime_type}
                  {item.width && item.height ? ` (${item.width}×${item.height})` : ""}
                </small>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
