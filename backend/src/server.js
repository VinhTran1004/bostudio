/**
 * @file backend/src/server.js
 * @description Entry point của máy chủ RESTful API Bơ Studio (Node.js + Express + MySQL).
 */

import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import apiRoutes from "./routes/index.js";
import { UPLOAD_ROOT } from "./utils/fileStorage.js";
import { ensureSchemaUpgrades } from "./config/migrate.js";
import { pool } from "./config/db.js";
import { securityHeaders } from "./middlewares/security.middleware.js";
import { startAutoCancelScheduler } from "./utils/scheduling.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIST = path.resolve(__dirname, "..", "..", "frontend", "dist");
const FRONTEND_INDEX = path.join(FRONTEND_DIST, "index.html");

const app = express();
app.disable("x-powered-by");
const PORT = Number(process.env.PORT) || 5000;
const IS_VERCEL = Boolean(process.env.VERCEL);

// Tin cậy Reverse Proxy (Vercel / Render / Nginx) để lấy đúng IP thật của client
app.set("trust proxy", 1);

// Tự động bổ sung các cột nghiệp vụ mới vào MySQL nếu chưa có
ensureSchemaUpgrades();
if (!IS_VERCEL) {
  // Khởi động tác vụ nền dọn đơn quá hạn (chỉ chạy trên server dài hạn, không chạy trên Vercel Serverless)
  startAutoCancelScheduler(60_000);
}

// Thiết lập HTTP Security Headers
app.use(securityHeaders);

// CORS cho phép React Frontend gọi API (chỉ mở localhost khi không chạy production — MED-04)
const isProd = process.env.NODE_ENV === "production";
const configuredOrigins = String(process.env.CORS_ORIGINS || process.env.BASE_URL || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);
const allowedOrigins = Array.from(
  new Set([
    ...configuredOrigins,
    ...(!isProd ? ["http://localhost:5173", "http://127.0.0.1:5173"] : []),
  ])
);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

// Giới hạn payload JSON ở mức an toàn 1MB (upload ảnh đi qua luồng multipart của Multer riêng)
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Phục vụ tệp ảnh tĩnh tại /uploads
app.use("/uploads", express.static(UPLOAD_ROOT));

// Định tuyến toàn bộ RESTful API dưới /api
app.use("/api", apiRoutes);

// Trả 404 JSON cho các đường dẫn /api/* không tồn tại
app.use("/api", (req, res) => {
  res.status(404).json({ success: false, error: `Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}` });
});

// Phục vụ bản build React Frontend (frontend/dist) khi triển khai gộp 1 host duy nhất (Render)
if (fs.existsSync(FRONTEND_INDEX)) {
  app.use(express.static(FRONTEND_DIST));
  app.get("*", (req, res) => {
    res.sendFile(FRONTEND_INDEX);
  });
} else {
  // Xử lý route không tồn tại khi chạy backend độc lập (dev local)
  app.use((req, res) => {
    res.status(404).json({ success: false, error: `Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}` });
  });
}

// Xử lý lỗi toàn cục (bao gồm lỗi Multer — không để lộ thông tin nội bộ ra response production)
app.use((err, req, res, next) => {
  console.error("Unhandled Express Error:", err);
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ success: false, error: "Kích thước tệp vượt quá giới hạn 15MB." });
  }
  if (err?.name === "MulterError") {
    return res.status(400).json({ success: false, error: `Lỗi tải tệp lên: ${err.message || "Tệp không hợp lệ."}` });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ success: false, error: "Dữ liệu gửi lên vượt quá giới hạn cho phép." });
  }
  const safeMessage =
    process.env.NODE_ENV === "production"
      ? "Đã xảy ra lỗi máy chủ nội bộ. Vui lòng thử lại sau."
      : err?.message || "Lỗi máy chủ nội bộ.";
  return res.status(err?.statusCode || 500).json({ success: false, error: safeMessage });
});

if (!IS_VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`Bơ Studio RESTful API Server đang chạy tại http://localhost:${PORT}`);
  });

  // Đóng sạch kết nối MySQL ngay khi Render dừng container cũ (tránh treo kết nối trên Filess.io)
  const gracefulShutdown = async () => {
    server.close();
    try {
      await pool.end();
    } catch {
      // Bỏ qua nếu pool đã đóng
    }
    process.exit(0);
  };
  process.on("SIGTERM", gracefulShutdown);
  process.on("SIGINT", gracefulShutdown);
}

export default app;
