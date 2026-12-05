/**
 * @file backend/src/utils/fileStorage.js
 * @description Quản lý tệp tin ảnh công khai (backend/uploads) và tệp ảnh gốc bảo mật (backend/storage/private).
 * Chống Path Traversal tuyệt đối và hỗ trợ dọn dẹp tệp ảnh mồ côi không còn tham chiếu trong CSDL.
 */

import path from "path";
import fsSync from "fs";
import fs from "fs/promises";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_VERCEL = Boolean(process.env.VERCEL);
const STORAGE_BASE = IS_VERCEL ? path.join("/tmp", "bo-studio") : path.resolve(__dirname, "..", "..");

/** Thư mục ảnh công khai (Banner, Concept, Avatar, Ảnh Watermark Preview) */
export const UPLOAD_ROOT = path.resolve(STORAGE_BASE, "uploads");

/** Thư mục ảnh riêng tư (Ảnh gốc sạch HQ & Ảnh đã Retouch HQ — KHÔNG phục vụ tĩnh công khai) */
export const PRIVATE_STORAGE_ROOT = path.resolve(STORAGE_BASE, "storage", "private");

/** Thư mục lưu đệm luồng multipart upload trên đĩa (tránh nạp 50x15MB vào RAM) */
export const TMP_UPLOAD_ROOT = path.resolve(STORAGE_BASE, "storage", "tmp");

// Đảm bảo thư mục lưu trữ luôn tồn tại khi chạy trên môi trường cloud sạch (Vercel/Render)
for (const dir of [UPLOAD_ROOT, PRIVATE_STORAGE_ROOT, TMP_UPLOAD_ROOT]) {
  try {
    fsSync.mkdirSync(dir, { recursive: true });
  } catch {
    // Bỏ qua nếu môi trường chỉ đọc trước khi khởi tạo
  }
}

function isInsideDirectory(targetPath, rootDir) {
  const normalizedRoot = rootDir.endsWith(path.sep) ? rootDir : rootDir + path.sep;
  return targetPath.startsWith(normalizedRoot) && targetPath !== rootDir;
}

/**
 * Giải mã đường dẫn thực tế trên ổ đĩa cho cả ảnh public (/uploads/...) và private (private:...)
 */
export function resolveStoredFilePath(fileUrl) {
  if (!fileUrl || typeof fileUrl !== "string") return null;

  if (fileUrl.startsWith("private:")) {
    const rawName = fileUrl.slice("private:".length).trim();
    if (!rawName || rawName.includes("..") || rawName.includes("/") || rawName.includes("\\")) return null;
    const fileName = path.basename(rawName);
    if (!fileName) return null;
    const targetPath = path.resolve(PRIVATE_STORAGE_ROOT, fileName);
    return isInsideDirectory(targetPath, PRIVATE_STORAGE_ROOT) ? targetPath : null;
  }

  if (fileUrl.startsWith("/uploads/")) {
    const rawName = fileUrl.slice("/uploads/".length).trim();
    if (!rawName || rawName.includes("..") || rawName.includes("/") || rawName.includes("\\")) return null;
    const fileName = path.basename(rawName);
    if (!fileName) return null;
    const targetPath = path.resolve(UPLOAD_ROOT, fileName);
    return isInsideDirectory(targetPath, UPLOAD_ROOT) ? targetPath : null;
  }

  return null;
}

export async function deleteUploadedFile(fileUrl) {
  const targetPath = resolveStoredFilePath(fileUrl);
  if (!targetPath) return false;

  try {
    await fs.unlink(targetPath);
    return true;
  } catch (err) {
    if (err?.code !== "ENOENT") {
      console.warn(`[File Cleanup Warning] Không thể xóa tệp ${targetPath}:`, err?.message);
    }
    return false;
  }
}

export async function deleteMultipleUploadedFiles(fileUrls) {
  const validUrls = (fileUrls || []).filter((u) => Boolean(u && typeof u === "string"));
  if (validUrls.length === 0) return 0;

  const results = await Promise.allSettled(validUrls.map((url) => deleteUploadedFile(url)));
  return results.filter((r) => r.status === "fulfilled" && r.value === true).length;
}

/**
 * Quét và xóa các tệp vật lý mồ côi trong backend/uploads và backend/storage/private
 * không còn được tham chiếu bởi bất kỳ bảng nào trong CSDL.
 */
export async function pruneOrphanStorageFiles(dbPool) {
  const referencedPublic = new Set([".gitkeep"]);
  const referencedPrivate = new Set([".gitkeep"]);

  const collectUrl = (url) => {
    if (!url || typeof url !== "string") return;
    if (url.startsWith("private:")) {
      referencedPrivate.add(path.basename(url.slice("private:".length)));
    } else if (url.startsWith("/uploads/")) {
      referencedPublic.add(path.basename(url.slice("/uploads/".length)));
    }
  };

  const [[userRows], [serviceRows], [conceptRows], [photogRows], [photoRows]] = await Promise.all([
    dbPool.query(`SELECT anh_dai_dien FROM nguoi_dung WHERE anh_dai_dien IS NOT NULL`),
    dbPool.query(`SELECT anh_bia FROM goi_dich_vu WHERE anh_bia IS NOT NULL`),
    dbPool.query(`SELECT anh_minh_hoa FROM chu_de_chup WHERE anh_minh_hoa IS NOT NULL`),
    dbPool.query(`SELECT anh_dai_dien FROM nhiep_anh_gia WHERE anh_dai_dien IS NOT NULL`),
    dbPool.query(`SELECT anh_xem_truoc, anh_goc_xem_truoc, anh_goc_bao_mat, anh_hau_ky_bao_mat FROM anh_trong_bo`),
  ]);

  for (const r of userRows) collectUrl(r.anh_dai_dien);
  for (const r of serviceRows) collectUrl(r.anh_bia);
  for (const r of conceptRows) collectUrl(r.anh_minh_hoa);
  for (const r of photogRows) collectUrl(r.anh_dai_dien);
  for (const p of photoRows) {
    collectUrl(p.anh_xem_truoc);
    collectUrl(p.anh_goc_xem_truoc);
    collectUrl(p.anh_goc_bao_mat);
    collectUrl(p.anh_hau_ky_bao_mat);
  }

  let removedPublic = 0;
  let removedPrivate = 0;

  try {
    const pubFiles = await fs.readdir(UPLOAD_ROOT);
    for (const file of pubFiles) {
      if (!referencedPublic.has(file)) {
        const fullPath = path.join(UPLOAD_ROOT, file);
        const stat = await fs.stat(fullPath).catch(() => null);
        if (stat?.isFile()) {
          await fs.unlink(fullPath).catch(() => {});
          removedPublic++;
        }
      }
    }
  } catch (err) {
    if (err?.code !== "ENOENT") console.warn("[Prune Warning] uploads:", err?.message);
  }

  try {
    const privFiles = await fs.readdir(PRIVATE_STORAGE_ROOT);
    for (const file of privFiles) {
      if (!referencedPrivate.has(file)) {
        const fullPath = path.join(PRIVATE_STORAGE_ROOT, file);
        const stat = await fs.stat(fullPath).catch(() => null);
        if (stat?.isFile()) {
          await fs.unlink(fullPath).catch(() => {});
          removedPrivate++;
        }
      }
    }
  } catch (err) {
    if (err?.code !== "ENOENT") console.warn("[Prune Warning] private storage:", err?.message);
  }

  try {
    const tmpFiles = await fs.readdir(TMP_UPLOAD_ROOT);
    for (const file of tmpFiles) {
      if (file !== ".gitkeep") {
        await fs.unlink(path.join(TMP_UPLOAD_ROOT, file)).catch(() => {});
      }
    }
  } catch (err) {
    if (err?.code !== "ENOENT") console.warn("[Prune Warning] tmp storage:", err?.message);
  }

  return { removedPublic, removedPrivate };
}
