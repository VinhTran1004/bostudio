/**
 * @file backend/src/controllers/upload.controller.js
 * @description RESTful API upload ảnh tối ưu bộ nhớ (Mục 5.1):
 * - Nhận luồng file từ ổ đĩa tạm (multer.diskStorage), chỉ đọc 16 byte đầu kiểm tra Magic Bytes.
 * - Giới hạn tối đa 3 luồng Sharp xử lý đóng dấu chìm song song để chống quá tải CPU/RAM.
 * - Luôn tự động dọn sạch file tạm trong khối finally.
 */

import path from "path";
import crypto from "crypto";
import { writeFile, mkdir, rename, copyFile, unlink } from "fs/promises";
import { UPLOAD_ROOT, PRIVATE_STORAGE_ROOT } from "../utils/fileStorage.js";
import { generateWatermarkedPreview } from "../utils/watermark.js";
import {
  detectSafeImageExtension,
  detectSafeImageExtensionFromFile,
  MAX_FILE_SIZE,
  MAX_FILES_PER_REQUEST,
} from "../middlewares/upload.middleware.js";

const SHARP_CONCURRENCY_LIMIT = 3;

async function moveTempFile(srcPath, destPath) {
  try {
    await rename(srcPath, destPath);
  } catch (err) {
    if (err?.code === "EXDEV") {
      await copyFile(srcPath, destPath);
      await unlink(srcPath).catch(() => {});
    } else {
      throw err;
    }
  }
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const current = nextIndex++;
      if (current >= items.length) break;
      results[current] = await mapper(items[current], current);
    }
  }

  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

export async function uploadImages(req, res) {
  const filesList = [];
  if (req.files) {
    if (Array.isArray(req.files)) {
      filesList.push(...req.files);
    } else {
      if (Array.isArray(req.files.files)) filesList.push(...req.files.files);
      if (Array.isArray(req.files.file)) filesList.push(...req.files.file);
    }
  } else if (req.file) {
    filesList.push(req.file);
  }

  const remainingTempPaths = new Set(filesList.map((f) => f?.path).filter(Boolean));

  try {
    if (filesList.length === 0) {
      return res.status(400).json({ error: "Không tìm thấy tệp ảnh hợp lệ trong yêu cầu." });
    }
    if (filesList.length > MAX_FILES_PER_REQUEST) {
      return res.status(400).json({
        error: `Số lượng tệp tải lên vượt quá giới hạn cho phép (${MAX_FILES_PER_REQUEST} tệp/lần).`,
      });
    }

    // Bước 1: Kiểm tra kích thước & Magic Bytes toàn bộ tệp trước khi ghi chính thức
    const validatedFiles = [];
    for (const file of filesList) {
      if (file.size > MAX_FILE_SIZE) {
        return res.status(400).json({ error: `Tệp "${file.originalname}" vượt quá kích thước cho phép 15MB.` });
      }

      const safeExtension = file.path
        ? await detectSafeImageExtensionFromFile(file.path)
        : detectSafeImageExtension(file.buffer);

      if (!safeExtension) {
        return res.status(400).json({
          error: `Tệp "${file.originalname}" không phải là ảnh hợp lệ (chỉ chấp nhận JPEG, PNG, WebP, GIF thực tế).`,
        });
      }
      validatedFiles.push({ file, safeExtension });
    }

    const applyWatermark = req.body?.applyWatermark === "true";
    await mkdir(UPLOAD_ROOT, { recursive: true });
    if (applyWatermark) {
      await mkdir(PRIVATE_STORAGE_ROOT, { recursive: true });
    }

    // Bước 2: Xử lý song song có kiểm soát (tối đa 3 luồng Sharp đồng thời)
    const uploadedItems = await mapWithConcurrency(
      validatedFiles,
      SHARP_CONCURRENCY_LIMIT,
      async ({ file, safeExtension }) => {
        const randomHex = crypto.randomBytes(8).toString("hex");

        if (applyWatermark) {
          const cleanFileName = `bo_clean_${Date.now()}_${randomHex}.${safeExtension}`;
          const cleanDestPath = path.join(PRIVATE_STORAGE_ROOT, cleanFileName);

          // Tạo bản preview đã tự động xoay EXIF + đốt watermark trực tiếp từ file tạm hoặc buffer
          const watermarkedBuffer = await generateWatermarkedPreview(file.path || file.buffer);
          const wmFileName = `bo_wm_${Date.now()}_${randomHex}.jpg`;
          await writeFile(path.join(UPLOAD_ROOT, wmFileName), watermarkedBuffer);

          // Di chuyển thẳng file gốc sạch sang kho riêng tư (không đọc lại toàn bộ vào RAM)
          if (file.path) {
            await moveTempFile(file.path, cleanDestPath);
            remainingTempPaths.delete(file.path);
          } else {
            await writeFile(cleanDestPath, file.buffer);
          }

          return {
            watermarkUrl: `/uploads/${wmFileName}`,
            cleanUrl: `private:${cleanFileName}`,
          };
        }

        // Ảnh công khai (Banner, Dịch vụ, Concept, Avatar)
        const safeFileName = `bo_${Date.now()}_${randomHex}.${safeExtension}`;
        const pubDestPath = path.join(UPLOAD_ROOT, safeFileName);
        if (file.path) {
          await moveTempFile(file.path, pubDestPath);
          remainingTempPaths.delete(file.path);
        } else {
          await writeFile(pubDestPath, file.buffer);
        }
        const url = `/uploads/${safeFileName}`;
        return { watermarkUrl: url, cleanUrl: url };
      }
    );

    const uploadedUrls = uploadedItems.map((item) => item.watermarkUrl);

    return res.json({
      success: true,
      url: uploadedUrls[0],
      urls: uploadedUrls,
      items: uploadedItems,
      count: uploadedUrls.length,
    });
  } catch (error) {
    console.error("Lỗi uploadImages:", error);
    return res.status(500).json({ error: "Có lỗi xảy ra khi xử lý tệp tin trên máy chủ." });
  } finally {
    // Dọn sạch mọi file tạm còn sót lại (ví dụ khi request bị từ chối ở bước kiểm tra định dạng)
    for (const tmpPath of remainingTempPaths) {
      await unlink(tmpPath).catch(() => {});
    }
  }
}
