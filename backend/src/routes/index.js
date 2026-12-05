import { Router } from "express";
import authRoutes from "./auth.routes.js";
import publicRoutes from "./public.routes.js";
import bookingRoutes from "./booking.routes.js";
import albumRoutes from "./album.routes.js";
import adminRoutes from "./admin.routes.js";
import photographerRoutes from "./photographer.routes.js";
import { verifyToken, requireStaff } from "../middlewares/auth.middleware.js";
import { webhookRateLimiter } from "../middlewares/security.middleware.js";
import { uploadMiddleware } from "../middlewares/upload.middleware.js";
import { uploadImages } from "../controllers/upload.controller.js";
import { handlePaymentWebhook } from "../controllers/webhook.controller.js";
import { createVnpayUrl, handleVnpayReturn, handleVnpayIpn } from "../controllers/vnpay.controller.js";
import { createReview } from "../controllers/review.controller.js";
import {
  issueNotificationStreamToken,
  streamNotifications,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../controllers/notification.controller.js";
import { pool } from "../config/db.js";

const router = Router();

// Health check kiểm tra API & kết nối MySQL
router.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    return res.json({ success: true, status: "OK", database: "connected" });
  } catch (err) {
    console.error("[Health Check DB Error]:", err?.message || err);
    return res.status(500).json({
      success: false,
      status: "ERROR",
      error: "Không thể kết nối cơ sở dữ liệu lúc này.",
    });
  }
});

router.use("/auth", authRoutes);
router.use("/", publicRoutes);
router.use("/bookings", bookingRoutes);
router.use("/", albumRoutes);
router.use("/admin", adminRoutes);
router.use("/photographer", photographerRoutes);

// Đánh giá 5 sao xác thực (chỉ khách đã đăng nhập & đơn HOAN_THANH)
router.post("/reviews", verifyToken, createReview);

// Thông báo thời gian thực (SSE & REST)
router.post("/notifications/stream-token", verifyToken, issueNotificationStreamToken);
router.get("/notifications/stream", streamNotifications);
router.get("/notifications", verifyToken, getNotifications);
router.patch("/notifications/read-all", verifyToken, markAllNotificationsRead);
router.patch("/notifications/:id/read", verifyToken, markNotificationRead);

// Upload ảnh (Nhân sự Studio: ADMIN hoặc PHOTOGRAPHER)
router.post(
  "/upload",
  verifyToken,
  requireStaff,
  uploadMiddleware.fields([
    { name: "files", maxCount: 50 },
    { name: "file", maxCount: 1 },
  ]),
  uploadImages
);

// Cổng thanh toán VNPay v2.1.0 (Tạo URL thanh toán, Return URL xác thực chữ ký, IPN Server-to-Server)
router.post("/payments/vnpay/create-url", verifyToken, createVnpayUrl);
router.get("/payments/vnpay/return", handleVnpayReturn);
router.get("/payments/vnpay/ipn", handleVnpayIpn);

// Payment Webhook dự phòng
router.post("/webhooks/payment", webhookRateLimiter, handlePaymentWebhook);

export default router;
