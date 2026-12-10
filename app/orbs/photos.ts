/**
 * 照片作为球体贴图。
 *
 * 上传的图会先被裁成正方形并压到 maxSize，一是球是圆的、方图正好，
 * 二是几十张原图直接当 background 会把内存和 localStorage 都撑爆。
 */

export type Photo = {
  id: string;
  name: string;
  /** 网站静态路径或压缩后的 data URL */
  src: string;
};

const PHOTOS_KEY = "orbs.photos.v1";

/** 把若干个文件转成正方形贴图。非图片文件会被静默跳过。 */
export async function filesToPhotos(files: File[], maxSize = 512): Promise<Photo[]> {
  const images = files.filter((f) => f.type.startsWith("image/"));
  const out: Photo[] = [];

  for (const file of images) {
    try {
      out.push(await fileToPhoto(file, maxSize));
    } catch {
      // 单张解码失败不该拖垮整批上传
    }
  }
  return out;
}

async function fileToPhoto(file: File, maxSize: number): Promise<Photo> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const target = Math.min(maxSize, side);

  const canvas = document.createElement("canvas");
  canvas.width = target;
  canvas.height = target;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 不可用");

  // 居中裁一个正方形，再缩到 target
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    target,
    target
  );
  bitmap.close();

  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    src: canvas.toDataURL("image/jpeg", 0.82),
  };
}

export function loadPhotos(): Photo[] {
  try {
    const raw = localStorage.getItem(PHOTOS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isPhoto);
  } catch {
    return [];
  }
}

/** 存不下时返回 false，让调用方提示用户，而不是整个页面炸掉 */
export function savePhotos(photos: Photo[]): boolean {
  try {
    localStorage.setItem(PHOTOS_KEY, JSON.stringify(photos));
    return true;
  } catch {
    return false;
  }
}

function isPhoto(value: unknown): value is Photo {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Record<string, unknown>;
  return typeof p.id === "string" && typeof p.name === "string" && typeof p.src === "string";
}
