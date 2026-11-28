/**
 * @file backend/src/middlewares/upload.middleware.js
 * @description Cấu hình Multer ghi tạm xuống ổ đĩa (diskStorage) thay vì nạp toàn bộ vào RAM (Mục 5.1),
 * kết hợp đọc đúng 16 byte đầu tiên để kiểm tra chữ ký nhị phân Magic Bytes.
 */

import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import { TMP_UPLOAD_ROOT } from "../utils/fileStorage.js";

export const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15MB mỗi file
export const MAX_FILES_PER_REQUEST = 50;

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    try {
      fs.mkdirSync(TMP_UPLOAD_ROOT, { recursive: true });
      cb(null, TMP_UPLOAD_ROOT);
    } catch (err) {
      cb(err);
    }
  },
  filename(_req, _file, cb) {
    const tmpName = `upload_tmp_${Date.now()}_${crypto.randomBytes(8).toString("hex")}.bin`;
    cb(null, tmpName);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES_PER_REQUEST,
  },
});

/**
 * Kiểm tra Magic Bytes nhị phân để xác định định dạng ảnh thực sự từ Buffer
 */
export function detectSafeImageExtension(buffer) {
  if (!buffer || buffer.length < 12) return null;

  // JPEG / JPG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }

  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }

  // GIF: 47 49 46 38
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return "gif";
  }

  // WebP: RIFF .... WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

/**
 * Đọc đúng 16 byte đầu tiên từ file trên ổ đĩa để xác thực Magic Bytes mà không cần nạp file 15MB vào RAM
 */
export async function detectSafeImageExtensionFromFile(filePath) {
  if (!filePath) return null;
  let handle;
  try {
    handle = await fsp.open(path.resolve(filePath), "r");
    const headerBuf = Buffer.alloc(16);
    const { bytesRead } = await handle.read(headerBuf, 0, 16, 0);
    if (bytesRead < 12) return null;
    return detectSafeImageExtension(headerBuf.subarray(0, bytesRead));
  } catch {
    return null;
  } finally {
    await handle?.close().catch(() => {});
  }
}
