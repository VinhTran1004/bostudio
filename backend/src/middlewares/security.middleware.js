/**
 * @file backend/src/middlewares/security.middleware.js
 * @description Middleware gắn HTTP Security Headers và giới hạn tần suất (Rate Limiting) chống Brute-force / Spam
 * không phụ thuộc thư viện bên ngoài (hoạt động 100% offline).
 */

const rateBuckets = new Map();

// Tự động dọn dẹp các khóa đã hết hạn mỗi 5 phút (unref để không giữ tiến trình khi chạy script kiểm thử)
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateBuckets.entries()) {
    if (entry.resetAt <= now) {
      rateBuckets.delete(key);
    }
  }
}, 5 * 60 * 1000);
cleanupTimer.unref?.();

/**
 * Middleware: Thiết lập các HTTP Security Headers chuẩn OWASP
 */
export function securityHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");

  // CSP chặt nhưng vẫn tương thích React SPA, Google OAuth, ảnh Unsplash & mã VietQR
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      "img-src 'self' data: blob: https://images.unsplash.com https://img.vietqr.io https://lh3.googleusercontent.com",
      "script-src 'self' https://accounts.google.com https://apis.google.com",
      "style-src 'self' 'unsafe-inline' https://accounts.google.com",
      "font-src 'self' data:",
      "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com",
      "frame-src 'self' https://accounts.google.com",
    ].join("; ")
  );

  if (process.env.NODE_ENV === "production" || req.secure) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  next();
}

/**
 * Tạo middleware giới hạn số lượng request theo địa chỉ IP thật (tin cậy Express `req.ip` sau `trust proxy`,
 * TUYỆT ĐỐI không đọc trực tiếp header `x-forwarded-for` do client tự giả mạo).
 */
export function createRateLimiter({
  keyPrefix = "global",
  windowMs = 15 * 60 * 1000,
  max = 20,
  message = "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.",
} = {}) {
  return (req, res, next) => {
    const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
    const key = `${keyPrefix}:${clientIp}`;
    const now = Date.now();

    let entry = rateBuckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      rateBuckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        success: false,
        error: message,
      });
    }

    return next();
  };
}

export const authRateLimiter = createRateLimiter({
  keyPrefix: "auth",
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Quá nhiều lần thử đăng nhập/đăng ký. Vui lòng đợi 15 phút trước khi thử lại.",
});

export const webhookRateLimiter = createRateLimiter({
  keyPrefix: "webhook",
  windowMs: 60 * 1000,
  max: 60,
  message: "Tần suất gọi Webhook vượt ngưỡng cho phép. Vui lòng thử lại sau.",
});

export const consultationRateLimiter = createRateLimiter({
  keyPrefix: "consultation",
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Bạn vừa gửi nhiều yêu cầu tư vấn liên tiếp. Vui lòng đợi 15 phút hoặc gọi trực tiếp hotline Studio.",
});

export const bookingRateLimiter = createRateLimiter({
  keyPrefix: "booking",
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Bạn thao tác đặt lịch quá nhanh. Vui lòng thử lại sau ít phút.",
});

export const passwordChangeRateLimiter = createRateLimiter({
  keyPrefix: "password-change",
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Quá nhiều lần thử đổi mật khẩu. Vui lòng đợi 15 phút trước khi thử lại.",
});

export const forgotPasswordRateLimiter = createRateLimiter({
  keyPrefix: "forgot-password",
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Bạn vừa gửi quá nhiều yêu cầu khôi phục mật khẩu. Vui lòng thử lại sau 15 phút.",
});

export const resetPasswordRateLimiter = createRateLimiter({
  keyPrefix: "reset-password",
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Quá nhiều lần thử nhập mã xác thực. Vui lòng đợi 15 phút trước khi thử lại.",
});
