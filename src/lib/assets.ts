import type { StudyAsset } from "../types";

export const MAX_STUDY_RECORD_FILES = 6;
export const MAX_ASSET_SIZE = 10 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function assetUrl(assetId: string, variant: "thumb" | "original" = "thumb"): string {
  return `/api/assets/${encodeURIComponent(assetId)}/${variant}`;
}

function assertImageFile(file: File) {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
    throw new Error("只支持 jpg、png、webp 图片。");
  }

  if (file.size > MAX_ASSET_SIZE) {
    throw new Error("单张图片不能超过 10 MB。");
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("图片无法读取，请换一张再试。"));
    };
    image.src = url;
  });
}

async function createThumbnail(file: File): Promise<Blob> {
  const image = await loadImage(file);
  const maxSide = 720;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("当前浏览器无法生成缩略图。");
  }

  canvas.width = width;
  canvas.height = height;
  context.drawImage(image, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("缩略图生成失败。"));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      0.82,
    );
  });
}

export async function uploadStudyAsset(file: File): Promise<StudyAsset> {
  assertImageFile(file);

  const thumbnail = await createThumbnail(file);
  const formData = new FormData();
  formData.append("file", file);
  formData.append("thumb", thumbnail, `${file.name.replace(/\.[^.]+$/, "")}.thumb.jpg`);

  const response = await fetch("/api/assets", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message ?? `图片上传失败（${response.status}）。`);
  }

  return (await response.json()) as StudyAsset;
}

export async function deleteStudyAsset(assetId: string): Promise<void> {
  const response = await fetch(`/api/assets/${encodeURIComponent(assetId)}`, {
    method: "DELETE",
  });

  if (!response.ok && response.status !== 404) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message ?? `图片删除失败（${response.status}）。`);
  }
}
