"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Film,
  GripVertical,
  ImagePlus,
  LoaderCircle,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { uploadProductMediaFile } from "@/lib/admin/upload-media.client";

export type MediaItem = {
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

function mediaUrlFor(item: MediaItem, supabaseUrl: string): string {
  if (item.external_url) return item.external_url;
  if (item.storage_bucket && item.storage_path) {
    return `${supabaseUrl}/storage/v1/object/public/${item.storage_bucket}/${item.storage_path}`;
  }
  return "";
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
  const [media, setMedia] = useState<MediaItem[]>(initialMedia);
  const [files, setFiles] = useState<File[]>([]);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [thumbnailZoneActive, setThumbnailZoneActive] = useState(false);
  const [uploadDropActive, setUploadDropActive] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const primaryImage =
    media.find((m) => m.media_type === "image" && m.is_primary) ||
    media.find((m) => m.media_type === "image") ||
    null;

  async function persistMediaOrder(
    nextList: MediaItem[],
    primaryImageId: string | null,
    previousList: MediaItem[],
  ) {
    setSavingOrder(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/products/${productId}/media`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderedMediaIds: nextList.map((item) => item.id),
          primaryImageId,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        primaryImageId?: string | null;
        message?: string;
      };
      if (!res.ok) throw new Error(data.message || "Could not save media order.");
      setMedia(
        nextList.map((item, idx) => ({
          ...item,
          sort_order: idx,
          is_primary: item.id === (data.primaryImageId ?? primaryImageId),
        })),
      );
      setStatus("Saved gallery order & storefront thumbnail.");
      router.refresh();
    } catch (err) {
      setMedia(previousList);
      setError(err instanceof Error ? err.message : "Could not save media order.");
    } finally {
      setSavingOrder(false);
    }
  }

  function moveMedia(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;
    const fromIndex = media.findIndex((item) => item.id === sourceId);
    const toIndex = media.findIndex((item) => item.id === targetId);
    if (fromIndex < 0 || toIndex < 0) return;

    const updated = [...media];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);

    // If user dragged an image into the very first image slot, make it the storefront thumbnail too
    const firstImage = updated.find((item) => item.media_type === "image") ?? null;
    const nextPrimaryId =
      moved.media_type === "image" && firstImage?.id === moved.id
        ? moved.id
        : primaryImage?.id ?? firstImage?.id ?? null;

    const previousList = media;
    setMedia(
      updated.map((item, idx) => ({
        ...item,
        sort_order: idx,
        is_primary: item.id === nextPrimaryId,
      })),
    );
    void persistMediaOrder(updated, nextPrimaryId, previousList);
  }

  function stepMedia(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= media.length) return;
    moveMedia(media[index].id, media[target].id);
  }

  function setThumbnail(imageId: string) {
    const target = media.find((item) => item.id === imageId);
    if (!target || target.media_type !== "image") return;
    const previousList = media;
    setMedia((prev) =>
      prev.map((item) => ({ ...item, is_primary: item.id === imageId })),
    );
    void persistMediaOrder(media, imageId, previousList);
  }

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
        : media.reduce((max, item) => Math.max(max, item.sort_order + 1), 0);

      let firstImageTagged = !replaceExisting && Boolean(primaryImage);
      const uploadedItems: MediaItem[] = [];

      for (let i = 0; i < sorted.length; i++) {
        const file = sorted[i];
        setStatus(`Uploading ${i + 1} of ${sorted.length}: ${file.name}…`);
        const isImage = file.type.startsWith("image/");
        const shouldBePrimary = isImage && !firstImageTagged;
        if (shouldBePrimary) firstImageTagged = true;

        const inserted = (await uploadProductMediaFile({
          productId,
          file,
          sortOrder: baseOrder + i,
          isPrimary: shouldBePrimary,
          altText: productName,
          replaceExistingImages: replaceExisting && isImage && i === 0,
          preserveFilename: true,
        })) as MediaItem;
        uploadedItems.push(inserted);
      }

      setMedia((prev) => {
        const kept = replaceExisting
          ? prev.filter((item) => item.media_type === "video")
          : prev;
        return [...kept, ...uploadedItems].sort((a, b) => a.sort_order - b.sort_order);
      });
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
      setMedia((prev) => prev.filter((item) => item.id !== mediaId));
      setStatus("Media item removed.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete media.");
    } finally {
      setDeletingId(null);
    }
  }

  function addPickedFiles(incoming: FileList | File[]) {
    const allowed = new Set(["image/webp", "image/png", "image/jpeg", "video/mp4", "video/webm"]);
    const picked = Array.from(incoming).filter((file) => allowed.has(file.type));
    if (picked.length < incoming.length) {
      setError("Some files were skipped. Supported formats: WebP, PNG, JPEG, MP4, WebM.");
    } else {
      setError("");
    }
    if (picked.length > 0) {
      setFiles((prev) => [...prev, ...picked]);
    }
  }

  const draggedItem = draggedId ? media.find((m) => m.id === draggedId) : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <form
        onSubmit={(e) => void handleUpload(e)}
        className="admin-card"
        style={{ display: "flex", flexDirection: "column", gap: 14 }}
      >
        <div className="admin-card-head" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="admin-card-title">Upload product images &amp; videos</h2>
            <p className="admin-page-subtitle">
              Videos always play first when the storefront product page loads. Drag any image below to set the thumbnail.
            </p>
          </div>
          <span className="admin-pill admin-pill-neutral">WebP / PNG / JPEG / MP4 / WebM</span>
        </div>

        <label
          className={`admin-dropzone${uploadDropActive ? " admin-dropzone-active" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setUploadDropActive(true);
          }}
          onDragLeave={() => setUploadDropActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setUploadDropActive(false);
            if (e.dataTransfer.files?.length) {
              addPickedFiles(e.dataTransfer.files);
            }
          }}
        >
          <ImagePlus size={22} aria-hidden="true" />
          <span>
            <strong>Click to choose images or videos</strong> or drag files here
          </span>
          <small>Supports images &amp; product videos up to 50 MB each</small>
          <input
            type="file"
            multiple
            accept="image/webp,image/png,image/jpeg,video/mp4,video/webm"
            disabled={uploading}
            style={{ display: "none" }}
            onChange={(e) => {
              if (e.target.files?.length) addPickedFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>

        {files.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {files.map((file, idx) => (
              <span key={`${file.name}-${idx}`} className="admin-pill admin-pill-info" style={{ gap: 6 }}>
                {file.type.startsWith("video/") ? <Film size={12} /> : null}
                {file.name}
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  style={{ border: 0, background: "transparent", cursor: "pointer", padding: 0, color: "inherit" }}
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={replaceExisting}
            disabled={uploading}
            onChange={(e) => setReplaceExisting(e.target.checked)}
          />
          Replace existing product images when uploading new ones (keeps videos)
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

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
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
          {files.length > 0 && !uploading && (
            <button type="button" className="admin-btn-secondary" onClick={() => setFiles([])}>
              Clear queue
            </button>
          )}
        </div>
      </form>

      <section className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="admin-card-head" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="admin-card-title">Gallery order &amp; storefront thumbnail ({media.length})</h2>
            <p className="admin-page-subtitle">
              Drag cards to reorder. Drop any image onto the Thumbnail Box to set the storefront cover image.
            </p>
          </div>
          {savingOrder && (
            <span className="admin-pill admin-pill-info" style={{ gap: 6 }}>
              <LoaderCircle size={12} className="admin-spin" aria-hidden="true" />
              Saving…
            </span>
          )}
        </div>

        {/* Dedicated Storefront Thumbnail Drop Zone */}
        <div
          className={`admin-thumbnail-dropzone${thumbnailZoneActive ? " admin-thumbnail-dropzone-active" : ""}`}
          onDragOver={(e) => {
            if (!draggedItem || draggedItem.media_type !== "image") return;
            e.preventDefault();
            setThumbnailZoneActive(true);
          }}
          onDragLeave={() => setThumbnailZoneActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setThumbnailZoneActive(false);
            if (draggedItem && draggedItem.media_type === "image") {
              setThumbnail(draggedItem.id);
            } else if (draggedItem) {
              setError("Only images can be used as the card thumbnail. Videos still play first on the product page.");
            }
            setDraggedId(null);
            setDragOverId(null);
          }}
        >
          <div className="admin-thumbnail-preview">
            {primaryImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaUrlFor(primaryImage, supabaseUrl)}
                alt={primaryImage.alt_text || productName}
              />
            ) : (
              <ImagePlus size={22} aria-hidden="true" />
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <strong>Storefront Card Thumbnail</strong>
              <span className="admin-pill admin-pill-success">
                <Star size={11} aria-hidden="true" />
                {primaryImage ? "Active thumbnail" : "No image yet"}
              </span>
            </div>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--admin-muted-fg)" }}>
              {thumbnailZoneActive
                ? "Release to set this image as the product thumbnail!"
                : "Shown on product cards, search results, cart & checkout. Drag any image card here to replace."}
            </p>
          </div>
        </div>

        {media.length === 0 ? (
          <div className="admin-empty-state">
            <strong>No media uploaded yet</strong>
            <span>Add product photos or a demo video above.</span>
          </div>
        ) : (
          <div className="admin-media-grid">
            {media.map((item, idx) => {
              const url = mediaUrlFor(item, supabaseUrl);
              const isVideo = item.media_type === "video";
              const isDragging = draggedId === item.id;
              const isDragTarget = dragOverId === item.id && draggedId !== item.id;

              return (
                <div
                  key={item.id}
                  draggable={!savingOrder}
                  onDragStart={(e) => {
                    setDraggedId(item.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", item.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverId !== item.id) setDragOverId(item.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverId === item.id) setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const source = draggedId || e.dataTransfer.getData("text/plain");
                    setDraggedId(null);
                    setDragOverId(null);
                    if (source && source !== item.id) {
                      moveMedia(source, item.id);
                    }
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                    setThumbnailZoneActive(false);
                  }}
                  className={`admin-media-card${isDragging ? " admin-media-card-dragging" : ""}${
                    isDragTarget ? " admin-media-card-drop" : ""
                  }${item.is_primary ? " admin-media-card-primary" : ""}`}
                >
                  <div className="admin-media-card-top">
                    <span className="admin-media-drag-handle" title="Drag to reorder">
                      <GripVertical size={14} aria-hidden="true" />
                      #{idx + 1}
                    </span>
                    {isVideo ? (
                      <span className="admin-pill admin-pill-info" style={{ fontSize: 11 }}>
                        <Film size={11} aria-hidden="true" />
                        Plays 1st on PDP
                      </span>
                    ) : item.is_primary ? (
                      <span className="admin-pill admin-pill-success" style={{ fontSize: 11 }}>
                        <Star size={11} aria-hidden="true" />
                        Thumbnail
                      </span>
                    ) : (
                      <span className="admin-pill admin-pill-neutral" style={{ fontSize: 11 }}>
                        Image
                      </span>
                    )}
                  </div>

                  <div className="admin-media-thumb-box">
                    {isVideo ? (
                      <video src={url} controls style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt={item.alt_text || productName} />
                    )}
                  </div>

                  <small style={{ color: "var(--admin-muted-fg)", wordBreak: "break-all", fontSize: 11 }}>
                    {item.storage_path?.split("/").at(-1) || item.mime_type}
                    {item.width && item.height ? ` (${item.width}×${item.height})` : ""}
                  </small>

                  <div className="admin-media-actions">
                    <div style={{ display: "inline-flex", gap: 4 }}>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        style={{ minHeight: 28, padding: "0 7px" }}
                        aria-label="Move earlier"
                        disabled={idx === 0 || savingOrder}
                        onClick={() => stepMedia(idx, -1)}
                      >
                        <ArrowLeft size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        style={{ minHeight: 28, padding: "0 7px" }}
                        aria-label="Move later"
                        disabled={idx === media.length - 1 || savingOrder}
                        onClick={() => stepMedia(idx, 1)}
                      >
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </div>

                    <div style={{ display: "inline-flex", gap: 4 }}>
                      {!isVideo && !item.is_primary && (
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          style={{ minHeight: 28, padding: "0 8px", fontSize: 11 }}
                          disabled={savingOrder}
                          onClick={() => setThumbnail(item.id)}
                        >
                          <Star size={12} aria-hidden="true" />
                          Set thumb
                        </button>
                      )}
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        style={{ minHeight: 28, padding: "0 8px", color: "var(--admin-status-danger-fg)" }}
                        aria-label="Delete media"
                        disabled={deletingId === item.id}
                        onClick={() => void handleDelete(item.id)}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
