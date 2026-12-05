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

  const isExplicitDevOrTest =
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "test" ||
    process.execArgv?.includes("--test");

  if (!isExplicitDevOrTest) {
    throw new Error("[SECURITY FATAL] Thiếu biến môi trường JWT_SECRET! Vui lòng khai báo JWT_SECRET trong .env.");
  }
  if (!warnedFallbackSecret) {
    warnedFallbackSecret = true;
    console.warn("[Security Notice] Chưa cấu hình JWT_SECRET trong .env — đang dùng khóa mặc định cho môi trường phát triển/kiểm thử.");
  }
  return DEV_FALLBACK_JWT_SECRET;
}

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "2d";
const MEDIA_TOKEN_EXPIRES_IN = process.env.MEDIA_TOKEN_EXPIRES_IN || "15m";
const SSE_TOKEN_EXPIRES_IN = process.env.SSE_TOKEN_EXPIRES_IN || "5m";

/**
 * Tạo JWT Token cho người dùng sau khi đăng nhập / đăng ký
 */
export function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Tạo Signed Token ngắn hạn (mặc định 15 phút, chỉ đọc Media) dùng riêng cho URL xem/tải ảnh HQ:
 * Tránh lộ JWT phiên trên thanh địa chỉ hoặc Access Log (Mục 5.3).
 */
export function signMediaToken(userId) {
  return jwt.sign({ userId, purpose: "MEDIA_ACCESS" }, getJwtSecret(), {
    expiresIn: MEDIA_TOKEN_EXPIRES_IN,
  });
}

/**
 * Tạo Signed Token ngắn hạn (mặc định 5 phút, chỉ nghe luồng thông báo SSE):
 * Chống lộ JWT phiên chính trên query string `?token=...` của EventSource.
 */
export function signSseToken(userId) {
  return jwt.sign({ userId, purpose: "SSE_STREAM" }, getJwtSecret(), {
    expiresIn: SSE_TOKEN_EXPIRES_IN,
  });
}

/**
 * Xác thực chữ ký JWT đồng thời đối chiếu tài khoản, thời điểm đổi mật khẩu & vai trò hiện hành trong CSDL:
 * Đảm bảo tài khoản bị xóa, đổi mật khẩu hoặc thay đổi phân quyền có hiệu lực thu hồi tức thì.
 * @param {string} token
 * @param {{ allowMediaToken?: boolean, allowSseToken?: boolean, requireSseToken?: boolean }} options
 */
export async function verifyJwtAndLoadUser(
  token,
  { allowMediaToken = false, allowSseToken = false, requireSseToken = false } = {}
) {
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

  // Chặn dùng Signed SSE Token để gọi API nghiệp vụ thông thường
  if (decoded?.purpose === "SSE_STREAM" && !allowSseToken) {
    const err = new Error("Token thông báo SSE không được phép gọi API nghiệp vụ.");
    err.statusCode = 401;
    throw err;
  }

  // Khi mở SSE qua query string `?token=...`, bắt buộc dùng đúng SSE Token ngắn hạn
  if (requireSseToken && decoded?.purpose !== "SSE_STREAM") {
    const err = new Error("Vui lòng dùng SSE Token ngắn hạn để kết nối luồng thông báo.");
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
    `SELECT ma_nguoi_dung, email, ho_ten, so_dien_thoai, vai_tro, nguon_dang_nhap, anh_dai_dien, thoi_diem_doi_mat_khau
     FROM nguoi_dung WHERE ma_nguoi_dung = ? LIMIT 1`,
    [targetUserId]
  );
  const userRow = rows[0];
  if (!userRow) {
    const err = new Error("Tài khoản không còn tồn tại hoặc đã bị vô hiệu hóa. Vui lòng đăng nhập lại.");
    err.statusCode = 401;
    throw err;
  }

  // Thu hồi tức thì mọi JWT đã cấp trước thời điểm người dùng đổi mật khẩu
  if (userRow.thoi_diem_doi_mat_khau && decoded?.iat) {
    const changedAtMs = new Date(userRow.thoi_diem_doi_mat_khau).getTime();
    const tokenIssuedMs = Number(decoded.iat) * 1000;
    if (!Number.isNaN(changedAtMs) && tokenIssuedMs + 1000 < changedAtMs) {
      const err = new Error("Mật khẩu tài khoản vừa được thay đổi. Vui lòng đăng nhập lại để tiếp tục.");
      err.statusCode = 401;
      throw err;
    }
  }

  return {
    id: userRow.ma_nguoi_dung,
    userId: userRow.ma_nguoi_dung,
    email: userRow.email,
    fullName: userRow.ho_ten,
    phone: userRow.so_dien_thoai,
    role: userRow.vai_tro,
    authProvider: userRow.nguon_dang_nhap || "LOCAL",
    avatarUrl: userRow.anh_dai_dien || null,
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
 * Middleware: Xác thực tùy chọn — nếu có Bearer token hợp lệ thì gắn `req.user`,
 * nếu không có hoặc hết hạn thì vẫn cho đi tiếp (dùng cho API công khai có dữ liệu nâng cao cho nhân sự).
 */
export async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  if (!token) return next();
  try {
    req.user = await verifyJwtAndLoadUser(token);
  } catch {
    req.user = null;
  }
  return next();
}

/**
 * Middleware: Yêu cầu quyền Khách hàng (CUSTOMER) — chặn Admin/Nhiếp ảnh gia gọi API tự đặt lịch.
 */
export function requireCustomer(req, res, next) {
  if (!req.user || req.user.role !== "CUSTOMER") {
    return res.status(403).json({
      success: false,
      error: "Chỉ tài khoản Khách hàng mới có thể tự đặt lịch trên cổng này.",
    });
  }
  return next();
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
      `SELECT ma_nhiep_anh_gia, ho_ten, so_truong, so_nam_kinh_nghiem, anh_dai_dien, gioi_thieu FROM nhiep_anh_gia WHERE ma_nguoi_dung = ? LIMIT 1`,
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
      id: profile.ma_nhiep_anh_gia,
      fullName: profile.ho_ten,
      specialty: profile.so_truong,
      experienceYears: Number(profile.so_nam_kinh_nghiem),
      avatarUrl: profile.anh_dai_dien,
      bio: profile.gioi_thieu,
    };
    return next();
  } catch (error) {
    console.error("Lỗi requirePhotographer:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi kiểm tra hồ sơ nhiếp ảnh gia." });
  }
}
