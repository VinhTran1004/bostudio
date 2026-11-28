/**
 * @file backend/src/middlewares/auth.middleware.js
 * @description Middleware xác thực JWT Bearer Token và phân quyền 3 cấp (CUSTOMER / PHOTOGRAPHER / ADMIN).
 */

import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

const DEV_FALLBACK_JWT_SECRET = "bo-studio-dev-only-jwt-secret-2026";
let warnedFallbackSecret = false;

/**
 * Lấy khóa bí mật ký JWT thống nhất toàn hệ thống.
 * Trong môi trường production bắt buộc cấu hình JWT_SECRET riêng biệt.
 */
export function getJwtSecret() {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) return configured;

  if (process.env.NODE_ENV === "production") {
    throw new Error("[SECURITY FATAL] Thiếu biến môi trường JWT_SECRET trong môi trường production!");
  }
  if (!warnedFallbackSecret) {
    warnedFallbackSecret = true;
    console.warn("[Security Notice] Chưa cấu hình JWT_SECRET trong .env — đang dùng khóa mặc định cho môi trường phát triển.");
  }
  return DEV_FALLBACK_JWT_SECRET;
}

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";
const MEDIA_TOKEN_EXPIRES_IN = process.env.MEDIA_TOKEN_EXPIRES_IN || "15m";

/**
 * Tạo JWT Token cho người dùng sau khi đăng nhập / đăng ký
 */
export function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Tạo Signed Token ngắn hạn (mặc định 15 phút, chỉ đọc Media) dùng riêng cho URL xem/tải ảnh HQ:
 * Tránh lộ JWT phiên 7 ngày trên thanh địa chỉ hoặc Access Log (Mục 5.3).
 */
export function signMediaToken(userId) {
  return jwt.sign({ userId, purpose: "MEDIA_ACCESS" }, getJwtSecret(), {
    expiresIn: MEDIA_TOKEN_EXPIRES_IN,
  });
}

/**
 * Xác thực chữ ký JWT đồng thời đối chiếu tài khoản & vai trò hiện hành trong CSDL:
 * Đảm bảo tài khoản bị xóa hoặc thay đổi phân quyền có hiệu lực thu hồi tức thì.
 * @param {string} token
 * @param {{ allowMediaToken?: boolean }} options
 */
export async function verifyJwtAndLoadUser(token, { allowMediaToken = false } = {}) {
  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    const err = new Error("Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.");
    err.statusCode = 401;
    throw err;
  }

  // Chặn dùng Signed Media Token (trên URL ảnh) để gọi các API nghiệp vụ thông thường
  if (decoded?.purpose === "MEDIA_ACCESS" && !allowMediaToken) {
    const err = new Error("Token truy cập ảnh ngắn hạn không được phép gọi API nghiệp vụ.");
    err.statusCode = 401;
    throw err;
  }

  const targetUserId = decoded?.userId || decoded?.id;
  if (!targetUserId) {
    const err = new Error("Thông tin định danh trong token không hợp lệ.");
    err.statusCode = 401;
    throw err;
  }

  const [rows] = await pool.query(
    `SELECT id, email, full_name, phone, role, auth_provider, avatar_url
     FROM users WHERE id = ? LIMIT 1`,
    [targetUserId]
  );
  const userRow = rows[0];
  if (!userRow) {
    const err = new Error("Tài khoản không còn tồn tại hoặc đã bị vô hiệu hóa. Vui lòng đăng nhập lại.");
    err.statusCode = 401;
    throw err;
  }

  return {
    id: userRow.id,
    userId: userRow.id,
    email: userRow.email,
    fullName: userRow.full_name,
    phone: userRow.phone,
    role: userRow.role,
    authProvider: userRow.auth_provider || "LOCAL",
    avatarUrl: userRow.avatar_url || null,
  };
}

/**
 * Middleware: Yêu cầu đăng nhập (Authorization: Bearer <token>)
 */
export async function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      error: "Vui lòng đăng nhập để thực hiện thao tác này.",
    });
  }

  try {
    req.user = await verifyJwtAndLoadUser(token);
    return next();
  } catch (error) {
    if (error?.statusCode === 401) {
      return res.status(401).json({
        success: false,
        error: error.message,
      });
    }
    console.error("Lỗi verifyToken:", error);
    return res.status(500).json({
      success: false,
      error: "Lỗi máy chủ khi xác thực phiên đăng nhập.",
    });
  }
}

/**
 * Middleware: Yêu cầu quyền Quản trị viên (ADMIN)
 */
export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      error: "Từ chối truy cập: Bạn không có quyền quản trị viên.",
    });
  }
  return next();
}

/**
 * Middleware: Yêu cầu quyền nhân sự Studio (ADMIN hoặc PHOTOGRAPHER) — dùng cho tải ảnh lên hệ thống.
 */
export function requireStaff(req, res, next) {
  if (!req.user || !["ADMIN", "PHOTOGRAPHER"].includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      error: "Từ chối truy cập: Chỉ nhân sự Studio mới được phép thực hiện thao tác này.",
    });
  }
  return next();
}

/**
 * Middleware: Yêu cầu quyền Nhiếp ảnh gia (PHOTOGRAPHER) và nạp hồ sơ `req.photographer`.
 */
export async function requirePhotographer(req, res, next) {
  if (!req.user || req.user.role !== "PHOTOGRAPHER") {
    return res.status(403).json({
      success: false,
      error: "Từ chối truy cập: Chức năng này chỉ dành cho tài khoản Nhiếp ảnh gia.",
    });
  }

  try {
    const [rows] = await pool.query(
      `SELECT id, full_name, specialty, experience_years, avatar_url, bio FROM photographers WHERE user_id = ? LIMIT 1`,
      [req.user.userId]
    );
    const profile = rows[0];
    if (!profile) {
      return res.status(403).json({
        success: false,
        error: "Tài khoản chưa được liên kết với hồ sơ Nhiếp ảnh gia. Vui lòng liên hệ Quản trị viên.",
      });
    }
    req.photographer = {
      id: profile.id,
      fullName: profile.full_name,
      specialty: profile.specialty,
      experienceYears: Number(profile.experience_years),
      avatarUrl: profile.avatar_url,
      bio: profile.bio,
    };
    return next();
  } catch (error) {
    console.error("Lỗi requirePhotographer:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi kiểm tra hồ sơ nhiếp ảnh gia." });
  }
}
