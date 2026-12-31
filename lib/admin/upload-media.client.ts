export type MediaDimensions = {
  width: number;
  height: number;
  durationSeconds?: number;
};

export async function readMediaDimensions(file: File): Promise<MediaDimensions | null> {
  if (file.type.startsWith("image/")) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve({
          width: img.naturalWidth || 1080,
          height: img.naturalHeight || 1080,
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }

  if (file.type.startsWith("video/")) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        URL.revokeObjectURL(url);
        resolve({
          width: video.videoWidth || 1280,
          height: video.videoHeight || 720,
          durationSeconds: Number.isFinite(video.duration) && video.duration > 0
            ? Number(video.duration.toFixed(2))
            : undefined,
        });
      };
      video.onerror = () => {
        URL.revokeObjectURL(url);
        resolve({ width: 1280, height: 720 });
      };
      video.src = url;
    });
  }

  return null;
}

const MAX_OPTIMIZED_IMAGE_DIMENSION = 1400;
const TARGET_WEBP_QUALITY = 0.84;
const WEBP_REENCODE_THRESHOLD_BYTES = 150 * 1024;

function toWebpFilename(filename: string): string {
  const dot = filename.lastIndexOf(".");
  const stem = dot > 0 ? filename.slice(0, dot) : filename;
  return `${stem || "product-image"}.webp`;
}

export async function optimizeProductImageForUpload(
  file: File,
  dims: MediaDimensions | null,
): Promise<{ file: File; dims: MediaDimensions | null }> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.type === "image/gif") {
    return { file, dims };
  }

  const maxDim = dims ? Math.max(dims.width, dims.height) : 0;
  if (
    file.type === "image/webp" &&
    file.size <= WEBP_REENCODE_THRESHOLD_BYTES &&
    maxDim > 0 &&
    maxDim <= MAX_OPTIMIZED_IMAGE_DIMENSION
  ) {
    return { file, dims };
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Could not decode image"));
      element.src = url;
    });

    const naturalW = img.naturalWidth || dims?.width || 1080;
    const naturalH = img.naturalHeight || dims?.height || 1080;
    const scale = Math.min(1, MAX_OPTIMIZED_IMAGE_DIMENSION / Math.max(naturalW, naturalH));
    const targetW = Math.max(1, Math.round(naturalW * scale));
    const targetH = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { file, dims };
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", TARGET_WEBP_QUALITY),
    );
    if (!blob) return { file, dims };
    if (file.type === "image/webp" && blob.size >= file.size && scale === 1) {
      return { file, dims };
    }

    return {
      file: new File([blob], toWebpFilename(file.name), {
        type: "image/webp",
        lastModified: file.lastModified,
      }),
      dims: { width: targetW, height: targetH },
    };
  } catch {
    return { file, dims };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const DIRECT_UPLOAD_LIMIT_BYTES = 3.5 * 1024 * 1024;

export async function uploadProductMediaFile(params: {
  productId: string;
  file: File;
  sortOrder: number;
  isPrimary: boolean;
  altText: string;
  replaceExistingImages?: boolean;
  preserveFilename?: boolean;
}): Promise<Record<string, unknown>> {
  const initialDims = await readMediaDimensions(params.file);
  const optimized = await optimizeProductImageForUpload(params.file, initialDims);
  const uploadFile = optimized.file;
  const dims = optimized.dims;

  if (uploadFile.size <= DIRECT_UPLOAD_LIMIT_BYTES) {
    const body = new FormData();
    body.append("file", uploadFile);
    body.append("sortOrder", String(params.sortOrder));
    body.append("isPrimary", String(params.isPrimary));
    body.append("preserveFilename", String(params.preserveFilename ?? true));
    body.append("altText", params.altText);
    if (params.replaceExistingImages) {
      body.append("replaceExistingImages", "true");
    }
    if (dims) {
      body.append("width", String(dims.width));
      body.append("height", String(dims.height));
      if (dims.durationSeconds) {
        body.append("durationSeconds", String(dims.durationSeconds));
      }
    }

    const res = await fetch(`/api/admin/products/${params.productId}/media`, {
      method: "POST",
      body,
    });
    const data = (await res.json().catch(() => ({}))) as { media?: Record<string, unknown>; message?: string };
    if (!res.ok || !data.media) {
      throw new Error(data.message || `Failed uploading ${uploadFile.name}`);
    }
    return data.media;
  }

  // Signed direct upload to Supabase Storage for larger videos/images (> 3.5 MB)
  const signRes = await fetch(`/api/admin/products/${params.productId}/media/sign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: uploadFile.name,
      contentType: uploadFile.type,
      fileSize: uploadFile.size,
      preserveFilename: params.preserveFilename ?? true,
    }),
  });
  const signData = (await signRes.json().catch(() => ({}))) as {
    signedUrl?: string;
    storagePath?: string;
    message?: string;
  };
  if (!signRes.ok || !signData.signedUrl || !signData.storagePath) {
    throw new Error(signData.message || `Could not prepare upload for ${uploadFile.name}`);
  }

  const putRes = await fetch(signData.signedUrl, {
    method: "PUT",
    headers: {
      "Content-Type": uploadFile.type,
      "x-upsert": "true",
    },
    body: uploadFile,
  });
  if (!putRes.ok) {
    throw new Error(`Direct storage upload failed (${putRes.status}) for ${uploadFile.name}`);
  }

  const registerRes = await fetch(`/api/admin/products/${params.productId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storagePath: signData.storagePath,
      mimeType: uploadFile.type,
      sortOrder: params.sortOrder,
      isPrimary: params.isPrimary,
      replaceExistingImages: Boolean(params.replaceExistingImages),
      altText: params.altText,
      width: dims?.width,
      height: dims?.height,
      durationSeconds: dims?.durationSeconds,
    }),
  });
  const registerData = (await registerRes.json().catch(() => ({}))) as {
    media?: Record<string, unknown>;
    message?: string;
  };
  if (!registerRes.ok || !registerData.media) {
    throw new Error(registerData.message || `Failed saving ${uploadFile.name} metadata`);
  }
  return registerData.media;
}
