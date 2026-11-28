/**
 * @file backend/src/utils/watermark.js
 * @description Module đóng dấu chìm (Burn-in Watermark) vật lý bằng Sharp.
 * Đã tối ưu (Mục 5.1): Tự động chuẩn hóa chiều ảnh theo cờ EXIF Orientation (.rotate())
 * của máy ảnh cơ Canon/Sony/iPhone trước khi tính tỷ lệ khung hình và đốt watermark.
 */

import sharp from "sharp";

/**
 * Nhận đầu vào là đường dẫn file tạm trên ổ đĩa (filePath) hoặc Buffer ảnh gốc.
 * @param {string | Buffer} inputSource
 * @returns {Promise<Buffer>}
 */
export async function generateWatermarkedPreview(inputSource) {
  const metadata = await sharp(inputSource).metadata();

  // Với cờ EXIF Orientation từ 5..8 (xoay 90° hoặc 270°), chiều rộng và chiều cao hiển thị thực tế đổi chỗ cho nhau
  const isRotated90 = Number(metadata.orientation || 1) >= 5 && Number(metadata.orientation || 1) <= 8;
  const rawWidth = metadata.width || 1200;
  const rawHeight = metadata.height || 800;
  const originalWidth = isRotated90 ? rawHeight : rawWidth;
  const originalHeight = isRotated90 ? rawWidth : rawHeight;

  const maxDimension = 1600;
  let targetWidth = originalWidth;
  let targetHeight = originalHeight;

  if (originalWidth > maxDimension || originalHeight > maxDimension) {
    if (originalWidth >= originalHeight) {
      targetWidth = maxDimension;
      targetHeight = Math.max(1, Math.round((originalHeight * maxDimension) / originalWidth));
    } else {
      targetHeight = maxDimension;
      targetWidth = Math.max(1, Math.round((originalWidth * maxDimension) / originalHeight));
    }
  }

  const fontSize = Math.max(24, Math.round(Math.min(targetWidth, targetHeight) * 0.055));
  const subFontSize = Math.round(fontSize * 0.45);

  const svgWatermark = `
    <svg width="${targetWidth}" height="${targetHeight}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#000000" flood-opacity="0.6"/>
        </filter>
      </defs>
      <style>
        .watermark-main {
          font-family: 'Playfair Display', Georgia, serif;
          font-weight: 700;
          font-size: ${fontSize}px;
          letter-spacing: 0.18em;
          fill: rgba(255, 255, 255, 0.48);
          filter: url(#shadow);
          text-anchor: middle;
        }
        .watermark-sub {
          font-family: system-ui, sans-serif;
          font-weight: 600;
          font-size: ${subFontSize}px;
          letter-spacing: 0.25em;
          fill: rgba(255, 255, 255, 0.42);
          filter: url(#shadow);
          text-anchor: middle;
        }
      </style>
      <g transform="rotate(-30, ${targetWidth / 2}, ${targetHeight / 2})">
        <text x="${targetWidth / 2}" y="${targetHeight / 2 - fontSize * 0.2}" class="watermark-main">BƠ STUDIO</text>
        <text x="${targetWidth / 2}" y="${targetHeight / 2 + subFontSize * 1.5}" class="watermark-sub">— BẢN DUYỆT THỬ NGHIỆM —</text>
      </g>
    </svg>
  `;

  return sharp(inputSource)
    .rotate()
    .resize(targetWidth, targetHeight, { fit: "fill" })
    .composite([
      {
        input: Buffer.from(svgWatermark),
        top: 0,
        left: 0,
      },
    ])
    .jpeg({ quality: 82, progressive: true })
    .toBuffer();
}
