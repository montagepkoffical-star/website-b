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
  const dims = await readMediaDimensions(params.file);

  if (params.file.size <= DIRECT_UPLOAD_LIMIT_BYTES) {
    const body = new FormData();
    body.append("file", params.file);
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
      throw new Error(data.message || `Failed uploading ${params.file.name}`);
    }
    return data.media;
  }

  // Signed direct upload to Supabase Storage for larger videos/images (> 3.5 MB)
  const signRes = await fetch(`/api/admin/products/${params.productId}/media/sign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: params.file.name,
      contentType: params.file.type,
      fileSize: params.file.size,
      preserveFilename: params.preserveFilename ?? true,
    }),
  });
  const signData = (await signRes.json().catch(() => ({}))) as {
    signedUrl?: string;
    storagePath?: string;
    message?: string;
  };
  if (!signRes.ok || !signData.signedUrl || !signData.storagePath) {
    throw new Error(signData.message || `Could not prepare upload for ${params.file.name}`);
  }

  const putRes = await fetch(signData.signedUrl, {
    method: "PUT",
    headers: {
      "Content-Type": params.file.type,
      "x-upsert": "true",
    },
    body: params.file,
  });
  if (!putRes.ok) {
    throw new Error(`Direct storage upload failed (${putRes.status}) for ${params.file.name}`);
  }

  const registerRes = await fetch(`/api/admin/products/${params.productId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storagePath: signData.storagePath,
      mimeType: params.file.type,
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
    throw new Error(registerData.message || `Failed saving ${params.file.name} metadata`);
  }
  return registerData.media;
}
