"use client";

import {
  CheckCircle2,
  CircleAlert,
  Film,
  GripVertical,
  ImagePlus,
  LoaderCircle,
  Plus,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { uploadProductMediaFile } from "@/lib/admin/upload-media.client";

export type CategoryOption = {
  id: string;
  name: string;
  slug: string;
};

export type ExtraDetailInput = {
  label: string;
  value: string;
};

export type ProductFormInitialData = {
  id?: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  cardAttribute: string;
  brand: string;
  status: "active" | "draft" | "archived";
  isFeatured: boolean;
  pricePkr: string;
  compareAtPkr: string;
  sku: string;
  stockQuantity: string;
  categoryIds: string[];
  extraDetails: ExtraDetailInput[];
};

type QueuedMediaFile = {
  localId: string;
  file: File;
  previewUrl: string;
  isVideo: boolean;
  isThumbnail: boolean;
};

function clientSlugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/['’]+/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

export default function ProductEditorForm({
  mode,
  categories,
  initial,
}: {
  mode: "create" | "edit";
  categories: CategoryOption[];
  initial: ProductFormInitialData;
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  const [slugEdited, setSlugEdited] = useState(mode === "edit");
  const [shortDescription, setShortDescription] = useState(initial.shortDescription);
  const [description, setDescription] = useState(initial.description);
  const [cardAttribute, setCardAttribute] = useState(initial.cardAttribute);
  const [brand, setBrand] = useState(initial.brand || "MontagePK");
  const [status, setStatus] = useState<"active" | "draft" | "archived">(initial.status);
  const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
  const [pricePkr, setPricePkr] = useState(initial.pricePkr);
  const [compareAtPkr, setCompareAtPkr] = useState(initial.compareAtPkr);
  const [sku, setSku] = useState(initial.sku);
  const [stockQuantity, setStockQuantity] = useState(initial.stockQuantity);
  const [categoryIds, setCategoryIds] = useState<string[]>(initial.categoryIds);
  const [extraDetails, setExtraDetails] = useState<ExtraDetailInput[]>(
    initial.extraDetails.length > 0 ? initial.extraDetails : [{ label: "", value: "" }],
  );

  // Create mode queued media with drag-and-drop reordering & thumbnail picking
  const [queuedMedia, setQueuedMedia] = useState<QueuedMediaFile[]>([]);
  const [dragQueuedId, setDragQueuedId] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    return () => {
      queuedMedia.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
    // Only revoke remaining object URLs on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onNameChange(val: string) {
    setName(val);
    if (!slugEdited && mode === "create") {
      setSlug(clientSlugify(val));
    }
  }

  function toggleCategory(catId: string) {
    setCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId],
    );
  }

  function addExtraDetailRow() {
    setExtraDetails((prev) => (prev.length >= 20 ? prev : [...prev, { label: "", value: "" }]));
  }

  function updateExtraDetail(index: number, field: "label" | "value", val: string) {
    setExtraDetails((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: val } : row)),
    );
  }

  function removeExtraDetail(index: number) {
    setExtraDetails((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      return next.length > 0 ? next : [{ label: "", value: "" }];
    });
  }

  function addQueuedFiles(fileList: FileList | File[]) {
    const allowed = new Set(["image/webp", "image/png", "image/jpeg", "video/mp4", "video/webm"]);
    const valid = Array.from(fileList).filter((f) => allowed.has(f.type));
    if (valid.length < fileList.length) {
      setError("Some unsupported files were skipped. Use WebP, PNG, JPEG, MP4, or WebM.");
    } else {
      setError("");
    }
    if (!valid.length) return;

    setQueuedMedia((prev) => {
      const alreadyHasThumbnail = prev.some((m) => m.isThumbnail);
      let tagged = alreadyHasThumbnail;
      const added: QueuedMediaFile[] = valid.map((file) => {
        const isVideo = file.type.startsWith("video/");
        const isThumbnail = !isVideo && !tagged;
        if (isThumbnail) tagged = true;
        return {
          localId: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          isVideo,
          isThumbnail,
        };
      });
      return [...prev, ...added];
    });
  }

  function reorderQueued(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;
    setQueuedMedia((prev) => {
      const from = prev.findIndex((m) => m.localId === sourceId);
      const to = prev.findIndex((m) => m.localId === targetId);
      if (from < 0 || to < 0) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      const firstImg = copy.find((m) => !m.isVideo);
      if (!moved.isVideo && firstImg?.localId === moved.localId) {
        return copy.map((m) => ({ ...m, isThumbnail: m.localId === moved.localId }));
      }
      return copy;
    });
  }

  function setQueuedThumbnail(localId: string) {
    setQueuedMedia((prev) =>
      prev.map((m) => ({
        ...m,
        isThumbnail: !m.isVideo && m.localId === localId,
      })),
    );
  }

  function removeQueuedFile(localId: string) {
    setQueuedMedia((prev) => {
      const target = prev.find((m) => m.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const remaining = prev.filter((m) => m.localId !== localId);
      if (!remaining.some((m) => m.isThumbnail)) {
        const firstImg = remaining.find((m) => !m.isVideo);
        if (firstImg) {
          return remaining.map((m) => ({ ...m, isThumbnail: m.localId === firstImg.localId }));
        }
      }
      return remaining;
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSavedMsg("");

    const payload = {
      name: name.trim(),
      slug: slug.trim(),
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      cardAttribute: cardAttribute.trim(),
      brand: brand.trim(),
      status,
      isFeatured,
      pricePkr: Number(pricePkr),
      compareAtPkr: compareAtPkr.trim() === "" ? null : Number(compareAtPkr),
      sku: sku.trim(),
      stockQuantity: Number(stockQuantity),
      categoryIds,
      extraDetails: extraDetails
        .map((row) => ({ label: row.label.trim(), value: row.value.trim() }))
        .filter((row) => row.label || row.value),
    };

    setSubmitting(true);
    setProgressText(mode === "create" ? "Creating product…" : "Saving changes…");

    try {
      const endpoint =
        mode === "create" ? "/api/admin/products" : `/api/admin/products/${initial.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        product?: { id: string; slug: string; name: string };
        message?: string;
      };

      if (!res.ok || !data.product) {
        throw new Error(data.message || "Could not save product.");
      }

      if (mode === "create" && queuedMedia.length > 0) {
        for (let i = 0; i < queuedMedia.length; i++) {
          const item = queuedMedia[i];
          setProgressText(`Uploading media ${i + 1} of ${queuedMedia.length}: ${item.file.name}…`);
          await uploadProductMediaFile({
            productId: data.product.id,
            file: item.file,
            sortOrder: i,
            isPrimary: item.isThumbnail,
            altText: data.product.name,
            preserveFilename: true,
          });
        }
      }

      if (mode === "create") {
        setProgressText("Product created! Opening product workspace…");
        router.push(`/admin/products/${data.product.id}`);
        router.refresh();
        return;
      }

      setSavedMsg("Product details, pricing, stock, and extra specs saved.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save product.");
    } finally {
      setSubmitting(false);
      setProgressText("");
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {error && (
        <div className="admin-alert admin-alert-danger" role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {savedMsg && (
        <div
          className="admin-alert"
          role="status"
          style={{ background: "var(--admin-status-success-bg)", color: "var(--admin-status-success-fg)" }}
        >
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="admin-form-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="admin-card-head" style={{ marginBottom: 0 }}>
              <h2 className="admin-card-title">Basic details</h2>
            </div>

            <div className="admin-field">
              <label htmlFor="prod-name">Product title *</label>
              <input
                id="prod-name"
                type="text"
                required
                maxLength={160}
                placeholder="e.g. Car Interior Cleaning Wipes (80 Pack)"
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
              />
            </div>

            <div className="admin-field-row">
              <div className="admin-field">
                <label htmlFor="prod-slug">URL slug</label>
                <input
                  id="prod-slug"
                  type="text"
                  maxLength={96}
                  placeholder="car-interior-cleaning-wipes"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value.toLowerCase());
                  }}
                />
                <small className="admin-field-hint">
                  Live URL: /products/{slug || "your-product-slug"}
                </small>
              </div>

              <div className="admin-field">
                <label htmlFor="prod-attr">Card badge / highlight</label>
                <input
                  id="prod-attr"
                  type="text"
                  maxLength={80}
                  placeholder="e.g. 80 Wipes · Streak-Free"
                  value={cardAttribute}
                  onChange={(e) => setCardAttribute(e.target.value)}
                />
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="prod-short">Short summary</label>
              <input
                id="prod-short"
                type="text"
                maxLength={280}
                placeholder="One-line pitch shown in search snippets & SEO"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="prod-desc">Full description</label>
              <textarea
                id="prod-desc"
                rows={4}
                maxLength={5000}
                placeholder="Detailed product description, usage instructions, and why customers love it…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </section>

          <section className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="admin-card-head" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="admin-card-title">Additional / Extra details</h2>
                <p className="admin-page-subtitle">
                  Optional specs shown on the product page (e.g. Material, Pack Size, Compatibility, Warranty).
                </p>
              </div>
              <button type="button" className="admin-btn-secondary" onClick={addExtraDetailRow}>
                <Plus size={14} aria-hidden="true" />
                Add detail
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {extraDetails.map((row, idx) => (
                <div key={idx} className="admin-extra-detail-row">
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="Label (e.g. Material)"
                    aria-label={`Detail ${idx + 1} label`}
                    value={row.label}
                    onChange={(e) => updateExtraDetail(idx, "label", e.target.value)}
                  />
                  <input
                    type="text"
                    maxLength={240}
                    placeholder="Value (e.g. Lint-free spunlace fabric)"
                    aria-label={`Detail ${idx + 1} value`}
                    value={row.value}
                    onChange={(e) => updateExtraDetail(idx, "value", e.target.value)}
                  />
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    aria-label={`Remove detail ${idx + 1}`}
                    onClick={() => removeExtraDetail(idx)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {mode === "create" && (
            <section className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="admin-card-head" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="admin-card-title">Images &amp; videos</h2>
                  <p className="admin-page-subtitle">
                    Videos always load first on the product page. Drag cards to reorder or pick the card thumbnail.
                  </p>
                </div>
                <span className="admin-pill admin-pill-neutral">WebP / PNG / JPEG / MP4 / WebM</span>
              </div>

              <label
                className={`admin-dropzone${dropActive ? " admin-dropzone-active" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropActive(true);
                }}
                onDragLeave={() => setDropActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDropActive(false);
                  if (e.dataTransfer.files?.length) addQueuedFiles(e.dataTransfer.files);
                }}
              >
                <ImagePlus size={22} aria-hidden="true" />
                <span>
                  <strong>Choose product images or demo video</strong> or drag them here
                </span>
                <small>You can drag to set the thumbnail before creating, or edit later</small>
                <input
                  type="file"
                  multiple
                  accept="image/webp,image/png,image/jpeg,video/mp4,video/webm"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    if (e.target.files?.length) addQueuedFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>

              {queuedMedia.length > 0 && (
                <div className="admin-media-grid">
                  {queuedMedia.map((item, idx) => (
                    <div
                      key={item.localId}
                      draggable
                      onDragStart={() => setDragQueuedId(item.localId)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragQueuedId) reorderQueued(dragQueuedId, item.localId);
                        setDragQueuedId(null);
                      }}
                      onDragEnd={() => setDragQueuedId(null)}
                      className={`admin-media-card${item.isThumbnail ? " admin-media-card-primary" : ""}`}
                    >
                      <div className="admin-media-card-top">
                        <span className="admin-media-drag-handle">
                          <GripVertical size={14} aria-hidden="true" />
                          #{idx + 1}
                        </span>
                        {item.isVideo ? (
                          <span className="admin-pill admin-pill-info" style={{ fontSize: 11 }}>
                            <Film size={11} aria-hidden="true" />
                            Plays 1st
                          </span>
                        ) : item.isThumbnail ? (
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
                        {item.isVideo ? (
                          <video src={item.previewUrl} muted controls style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.previewUrl} alt={item.file.name} />
                        )}
                      </div>

                      <small style={{ color: "var(--admin-muted-fg)", wordBreak: "break-all", fontSize: 11 }}>
                        {item.file.name}
                      </small>

                      <div className="admin-media-actions">
                        {!item.isVideo && !item.isThumbnail ? (
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            style={{ minHeight: 28, padding: "0 8px", fontSize: 11 }}
                            onClick={() => setQueuedThumbnail(item.localId)}
                          >
                            <Star size={12} aria-hidden="true" />
                            Set thumb
                          </button>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          style={{ minHeight: 28, padding: "0 8px", color: "var(--admin-status-danger-fg)" }}
                          aria-label={`Remove ${item.file.name}`}
                          onClick={() => removeQueuedFile(item.localId)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="admin-card-head" style={{ marginBottom: 0 }}>
              <h2 className="admin-card-title">Pricing &amp; stock</h2>
            </div>

            <div className="admin-field">
              <label htmlFor="prod-price">Price (PKR) *</label>
              <input
                id="prod-price"
                type="number"
                required
                min={0}
                step="1"
                placeholder="1499"
                value={pricePkr}
                onChange={(e) => setPricePkr(e.target.value)}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="prod-compare">Compare-at price (PKR, optional)</label>
              <input
                id="prod-compare"
                type="number"
                min={0}
                step="1"
                placeholder="1999"
                value={compareAtPkr}
                onChange={(e) => setCompareAtPkr(e.target.value)}
              />
              <small className="admin-field-hint">
                Must be higher than selling price to show discount badge.
              </small>
            </div>

            <div className="admin-field">
              <label htmlFor="prod-stock">Stock quantity *</label>
              <input
                id="prod-stock"
                type="number"
                required
                min={0}
                step={1}
                placeholder="100"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="prod-sku">SKU {mode === "create" ? "(auto if blank)" : "*"}</label>
              <input
                id="prod-sku"
                type="text"
                maxLength={64}
                required={mode === "edit"}
                placeholder="MPK-CARWIPES-80"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
              />
            </div>
          </section>

          <section className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="admin-card-head" style={{ marginBottom: 0 }}>
              <h2 className="admin-card-title">Visibility &amp; organization</h2>
            </div>

            <div className="admin-field">
              <label htmlFor="prod-status">Publishing status</label>
              <select
                id="prod-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as "active" | "draft" | "archived")}
              >
                <option value="active">Active (Live on storefront)</option>
                <option value="draft">Draft (Hidden from customers)</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="admin-field">
              <label htmlFor="prod-brand">Brand</label>
              <input
                id="prod-brand"
                type="text"
                maxLength={80}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              Feature on homepage / Featured filter
            </label>

            <div className="admin-field">
              <label>Categories</label>
              <div className="admin-checkbox-list">
                {categories.map((cat) => (
                  <label key={cat.id} className="admin-checkbox-chip">
                    <input
                      type="checkbox"
                      checked={categoryIds.includes(cat.id)}
                      onChange={() => toggleCategory(cat.id)}
                    />
                    <span>{cat.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </section>

          <button type="submit" className="admin-btn-primary" disabled={submitting} style={{ width: "100%" }}>
            {submitting ? (
              <LoaderCircle size={16} className="admin-spin" aria-hidden="true" />
            ) : (
              <Save size={16} aria-hidden="true" />
            )}
            {submitting
              ? progressText || "Saving…"
              : mode === "create"
              ? "Create product"
              : "Save product details"}
          </button>
        </div>
      </div>
    </form>
  );
}
