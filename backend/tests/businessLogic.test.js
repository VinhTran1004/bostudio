/**
 * @file backend/tests/businessLogic.test.js
 * @description Bộ kiểm thử đơn vị tự động (Node.js Built-in Test Runner) cho các thuật toán cốt lõi của Bơ Studio:
 * Điều phối lịch chụp, kiểm tra mốc đổi lịch 24h theo khung giờ thực tế, chống Path Traversal, VietQR, chống XSS Email,
 * chuẩn hóa chiều ảnh EXIF Orientation (.rotate()) và Signed Media Token ngắn hạn.
 */

import test from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET = process.env.JWT_SECRET || "unit-test-jwt-secret-bo-studio";
import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
import sharp from "sharp";
import {
  isValidTimeSlot,
  isValidFutureBookingDate,
  isAtLeastHoursBeforeBooking,
  getAdjacentTimeSlots,
  isOutdoorLocation,
  isStudioLocation,
} from "../src/utils/scheduling.js";
import { resolveStoredFilePath, UPLOAD_ROOT, PRIVATE_STORAGE_ROOT } from "../src/utils/fileStorage.js";
import { generateTransferDescription, generateVietQRUrl } from "../src/utils/vietqr.js";
import { escapeHtml } from "../src/utils/email/templates.js";
import { detectSafeImageExtension, detectSafeImageExtensionFromFile } from "../src/middlewares/upload.middleware.js";
import { generateWatermarkedPreview } from "../src/utils/watermark.js";
import { signMediaToken, verifyJwtAndLoadUser } from "../src/middlewares/auth.middleware.js";

test("1. Kiểm tra khung giờ chụp chuẩn & ca liền kề cho đệm di chuyển ngoại cảnh", () => {
  assert.equal(isValidTimeSlot("08:30 - 10:30"), true);
  assert.equal(isValidTimeSlot("07:00 - 09:00"), false);

  const firstAdj = getAdjacentTimeSlots("08:30 - 10:30");
  assert.equal(firstAdj.prevSlot, null);
  assert.equal(firstAdj.nextSlot, "10:30 - 12:30");

  const midAdj = getAdjacentTimeSlots("13:30 - 15:30");
  assert.equal(midAdj.prevSlot, "10:30 - 12:30");
  assert.equal(midAdj.nextSlot, "15:30 - 17:30");
});

test("2. Kiểm tra mốc đổi lịch trước 24 giờ tính đúng theo giờ bắt đầu từng time_slot", () => {
  assert.equal(isValidFutureBookingDate("2099-12-31"), true);
  assert.equal(isValidFutureBookingDate("2020-01-01"), false);

  // Giả lập một ca chụp cách hiện tại 26 giờ theo giờ Việt Nam (+07:00)
  const targetMs = Date.now() + 26 * 60 * 60 * 1000;
  const targetVN = new Date(targetMs + 7 * 60 * 60 * 1000);
  const dateStr = targetVN.toISOString().slice(0, 10);
  const hh = String(targetVN.getUTCHours()).padStart(2, "0");
  const mm = String(targetVN.getUTCMinutes()).padStart(2, "0");

  assert.equal(isAtLeastHoursBeforeBooking(dateStr, `${hh}:${mm} - 20:00`, 24), true);

  // Giả lập một ca chụp chỉ còn cách hiện tại 10 giờ -> phải trả về false
  const nearMs = Date.now() + 10 * 60 * 60 * 1000;
  const nearVN = new Date(nearMs + 7 * 60 * 60 * 1000);
  const nearDateStr = nearVN.toISOString().slice(0, 10);
  const nearHh = String(nearVN.getUTCHours()).padStart(2, "0");
  const nearMm = String(nearVN.getUTCMinutes()).padStart(2, "0");
  assert.equal(isAtLeastHoursBeforeBooking(nearDateStr, `${nearHh}:${nearMm} - 20:00`, 24), false);
});

test("3. Phân loại địa điểm Studio và Ngoại cảnh", () => {
  assert.equal(isOutdoorLocation("Ngoại cảnh Hà Nội"), true);
  assert.equal(isStudioLocation("Ngoại cảnh Hà Nội"), false);
  assert.equal(isOutdoorLocation("Bơ Studio & Ngoại cảnh"), true);
  assert.equal(isStudioLocation("Bơ Studio & Ngoại cảnh"), true);
  assert.equal(isStudioLocation(null), true);
});

test("4. Chống Path Traversal tuyệt đối khi giải mã đường dẫn ảnh lưu trữ", () => {
  assert.equal(resolveStoredFilePath("private:../../.env"), null);
  assert.equal(resolveStoredFilePath("/uploads/..\\../package.json"), null);
  assert.equal(resolveStoredFilePath("private:"), null);
  assert.equal(resolveStoredFilePath("/uploads/"), null);

  assert.equal(
    resolveStoredFilePath("private:bo_clean_123.png"),
    path.join(PRIVATE_STORAGE_ROOT, "bo_clean_123.png")
  );
  assert.equal(
    resolveStoredFilePath("/uploads/bo_wm_123.jpg"),
    path.join(UPLOAD_ROOT, "bo_wm_123.jpg")
  );
});

test("5. Kiểm tra Magic Bytes nhị phân, mã VietQR và chống XSS HTML Email", async () => {
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const fakeExe = Buffer.from("MZ_not_an_image_at_all");
  assert.equal(detectSafeImageExtension(pngMagic), "png");
  assert.equal(detectSafeImageExtension(fakeExe), null);

  const tmpFile = path.join(os.tmpdir(), `bo_magic_test_${Date.now()}.bin`);
  try {
    await fs.writeFile(tmpFile, pngMagic);
    assert.equal(await detectSafeImageExtensionFromFile(tmpFile), "png");
  } finally {
    await fs.unlink(tmpFile).catch(() => {});
  }

  const desc = generateTransferDescription("a1b2c3d4-e5f6-7890-1234-567890abcdef");
  assert.equal(desc, "BO STUDIO A1B2C3D4");
  const qr = generateVietQRUrl(420000, desc);
  assert.ok(qr.includes("amount=420000"));
  assert.ok(qr.includes("BO%20STUDIO%20A1B2C3D4"));

  assert.equal(escapeHtml(`<img onerror="alert(1)">`), `&lt;img onerror=&quot;alert(1)&quot;&gt;`);
});

test("6. Tự động xoay chiều ảnh dọc theo cờ EXIF Orientation=6 khi đóng dấu Watermark (Mục 5.1)", async () => {
  // Tạo ảnh gốc khung ngang 600x400 nhưng gắn cờ EXIF Orientation = 6 (chụp dọc 90° CW trên máy ảnh cơ)
  const rawExifPortrait = await sharp({
    create: { width: 600, height: 400, channels: 3, background: { r: 139, g: 158, b: 123 } },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();

  const wmBuffer = await generateWatermarkedPreview(rawExifPortrait);
  const outMeta = await sharp(wmBuffer).metadata();

  assert.equal(outMeta.width, 400, "Sau khi áp dụng .rotate(), chiều rộng ảnh dọc phải là 400px!");
  assert.equal(outMeta.height, 600, "Sau khi áp dụng .rotate(), chiều cao ảnh dọc phải là 600px!");
});

test("7. Signed Media Token ngắn hạn bị chặn gọi API nghiệp vụ khi không có cờ allowMediaToken (Mục 5.3)", async () => {
  const mediaToken = signMediaToken("00000000-0000-0000-0000-000000000000");
  await assert.rejects(
    () => verifyJwtAndLoadUser(mediaToken),
    (err) => err?.statusCode === 401 && err.message.includes("Token truy cập ảnh ngắn hạn")
  );
});
