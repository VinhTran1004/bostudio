/**
 * @file backend/src/controllers/auth.controller.js
 * @description RESTful API xử lý Đăng nhập, Đăng ký, Đăng nhập/Đăng ký Google OAuth 2.0,
 * Thông tin tài khoản, Cập nhật hồ sơ & Đổi mật khẩu.
 */

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { OAuth2Client } from "google-auth-library";
import { pool } from "../config/db.js";
import { signToken } from "../middlewares/auth.middleware.js";
import {
  sendStudioEmail,
  getPasswordResetOtpEmail,
  getGoogleAccountResetNoticeEmail,
} from "../utils/email/index.js";
import { recordAuditLog } from "../utils/realtime.js";
import {
  createCaptchaChallenge,
  verifyCaptchaChallenge,
  isLoginCaptchaRequired,
  recordLoginFailure,
  clearLoginFailures,
  LOGIN_CAPTCHA_THRESHOLD,
} from "../utils/captcha.js";
import {
  validateFullName,
  validateEmail,
  validateVietnamPhone,
  validateStrongPassword,
} from "../utils/validators.js";

/**
 * GET /api/auth/captcha
 * Cấp mã xác nhận SVG ngẫu nhiên (dùng 1 lần, hết hạn sau 3 phút).
 */
export async function getCaptcha(req, res) {
  const challenge = createCaptchaChallenge();
  return res.json({
    success: true,
    captchaId: challenge.captchaId,
    svg: challenge.svg,
    expiresInSeconds: challenge.expiresInSeconds,
  });
}

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID || "");

/**
 * Kiểm tra độ mạnh mật khẩu tối thiểu: >= 8 ký tự và chứa cả chữ cái lẫn chữ số.
 */
function isStrongPassword(password) {
  const s = String(password || "");
  return s.length >= 8 && /[a-zA-Z]/.test(s) && /[0-9]/.test(s);
}

/**
 * POST /api/auth/login
 */
export async function login(req, res) {
  try {
    const { email, password, captchaId, captchaAnswer } = req.body || {};
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ success: false, error: emailCheck.error });
    }
    if (typeof password !== "string" || !password || password.length > 128) {
      return res.status(400).json({ success: false, error: "Vui lòng nhập mật khẩu hợp lệ." });
    }

    const cleanEmail = emailCheck.value;
    const clientIp = req.ip || req.socket?.remoteAddress || "unknown";

    // Adaptive CAPTCHA: Bắt buộc xác nhận mã SVG khi IP+Email này đã nhập sai >= 3 lần
    if (isLoginCaptchaRequired(clientIp, cleanEmail)) {
      if (!verifyCaptchaChallenge(captchaId, captchaAnswer)) {
        return res.status(400).json({
          success: false,
          requireCaptcha: true,
          error: "Mã xác nhận không chính xác hoặc đã hết hạn. Vui lòng nhập mã mới.",
        });
      }
    }

    const [rows] = await pool.query(
      `SELECT id, email, password_hash, full_name, phone, role, auth_provider, avatar_url, created_at
       FROM users WHERE email = ? LIMIT 1`,
      [cleanEmail]
    );

    const user = rows[0];
    if (!user) {
      const fails = recordLoginFailure(clientIp, cleanEmail);
      const requireCaptcha = fails >= LOGIN_CAPTCHA_THRESHOLD;
      return res.status(401).json({
        success: false,
        requireCaptcha,
        error: requireCaptcha
          ? "Email hoặc mật khẩu không chính xác. Vui lòng nhập mã xác nhận bên dưới để tiếp tục."
          : "Email hoặc mật khẩu không chính xác.",
      });
    }

    // Chặn lỗi bcrypt.compare(password, null) khi tài khoản được tạo bằng Google chưa có mật khẩu
    if (!user.password_hash) {
      return res.status(400).json({
        success: false,
        error: "Tài khoản này được đăng ký bằng Google. Vui lòng chọn 'Tiếp tục với Google' để đăng nhập.",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      const fails = recordLoginFailure(clientIp, cleanEmail);
      const requireCaptcha = fails >= LOGIN_CAPTCHA_THRESHOLD;
      return res.status(401).json({
        success: false,
        requireCaptcha,
        error: requireCaptcha
          ? "Email hoặc mật khẩu không chính xác. Vui lòng nhập mã xác nhận bên dưới để tiếp tục."
          : "Email hoặc mật khẩu không chính xác.",
      });
    }

    clearLoginFailures(clientIp, cleanEmail);

    let photographerId = null;
    if (user.role === "PHOTOGRAPHER") {
      const [pRows] = await pool.query(`SELECT id FROM photographers WHERE user_id = ? LIMIT 1`, [user.id]);
      photographerId = pRows[0]?.id || null;
    }

    const userPayload = {
      userId: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      phone: user.phone,
      authProvider: user.auth_provider || "LOCAL",
      avatarUrl: user.avatar_url || null,
      photographerId,
    };

    const token = signToken(userPayload);

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        ...userPayload,
        createdAt: user.created_at,
      },
    });
  } catch (error) {
    console.error("Lỗi login:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi đăng nhập." });
  }
}

/**
 * POST /api/auth/google
 * Xác thực Google ID Token từ @react-oauth/google:
 * - Nếu email chưa tồn tại: tự động đăng ký tài khoản CUSTOMER mới (password_hash = NULL, auth_provider = 'GOOGLE').
 * - Nếu email đã tồn tại: tự động liên kết google_id & avatar_url vào tài khoản cũ (giữ nguyên đơn hàng & album).
 */
export async function googleAuth(req, res) {
  try {
    const { credential } = req.body || {};
    const clientId = process.env.GOOGLE_CLIENT_ID;

    if (!clientId) {
      return res.status(500).json({
        success: false,
        error: "Hệ thống chưa cấu hình GOOGLE_CLIENT_ID trên máy chủ.",
      });
    }

    if (!credential || typeof credential !== "string") {
      return res.status(400).json({
        success: false,
        error: "Thiếu mã xác thực Google (credential).",
      });
    }

    // Xác thực chữ ký số ID Token trực tiếp với máy chủ Google
    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch (verifyErr) {
      console.warn("Xác thực Google ID Token thất bại:", verifyErr?.message);
      return res.status(401).json({
        success: false,
        error: "Mã xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
      });
    }

    if (!payload || !payload.email || !payload.sub) {
      return res.status(401).json({
        success: false,
        error: "Không lấy được thông tin tài khoản từ Google.",
      });
    }

    if (!payload.email_verified) {
      return res.status(403).json({
        success: false,
        error: "Email Google này chưa được xác minh.",
      });
    }

    const googleId = String(payload.sub);
    const cleanEmail = String(payload.email).toLowerCase().trim();
    const googleName = String(payload.name || cleanEmail.split("@")[0]).trim().slice(0, 100);
    const googleAvatar = payload.picture ? String(payload.picture).slice(0, 500) : null;

    // Tìm user theo google_id hoặc email
    const [existingRows] = await pool.query(
      `SELECT id, email, full_name, phone, role, google_id, auth_provider, avatar_url, created_at
       FROM users
       WHERE google_id = ? OR email = ?
       LIMIT 1`,
      [googleId, cleanEmail]
    );

    let user = existingRows[0];
    let isNewUser = false;

    if (!user) {
      // Trường hợp 1: Đăng ký tài khoản mới bằng Google
      const newId = uuidv4();
      await pool.query(
        `INSERT INTO users (id, email, password_hash, full_name, phone, role, google_id, auth_provider, avatar_url)
         VALUES (?, ?, NULL, ?, NULL, 'CUSTOMER', ?, 'GOOGLE', ?)`,
        [newId, cleanEmail, googleName, googleId, googleAvatar]
      );

      user = {
        id: newId,
        email: cleanEmail,
        full_name: googleName,
        phone: null,
        role: "CUSTOMER",
        auth_provider: "GOOGLE",
        avatar_url: googleAvatar,
        created_at: new Date().toISOString(),
      };
      isNewUser = true;
    } else {
      // Trường hợp 2: Đã có tài khoản -> liên kết google_id & cập nhật avatar nếu chưa có
      if (["ADMIN", "PHOTOGRAPHER"].includes(user.role)) {
        return res.status(403).json({
          success: false,
          error: "Tài khoản nội bộ Studio (Admin / Nhiếp ảnh gia) chỉ hỗ trợ đăng nhập bằng mật khẩu để đảm bảo bảo mật.",
        });
      }

      if (!user.google_id || (!user.avatar_url && googleAvatar)) {
        await pool.query(
          `UPDATE users SET google_id = COALESCE(google_id, ?), avatar_url = COALESCE(avatar_url, ?) WHERE id = ?`,
          [googleId, googleAvatar, user.id]
        );
        user.avatar_url = user.avatar_url || googleAvatar;
      }
    }

    const userPayload = {
      userId: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      phone: user.phone,
      authProvider: user.auth_provider || "GOOGLE",
      avatarUrl: user.avatar_url || null,
    };

    const token = signToken(userPayload);

    return res.status(isNewUser ? 201 : 200).json({
      success: true,
      isNewUser,
      token,
      user: {
        id: user.id,
        ...userPayload,
        createdAt: user.created_at,
      },
    });
  } catch (error) {
    console.error("Lỗi googleAuth:", error);
    return res.status(500).json({
      success: false,
      error: "Lỗi máy chủ khi xác thực với Google.",
    });
  }
}

/**
 * POST /api/auth/register
 */
export async function register(req, res) {
  try {
    const { fullName, email, phone, password, confirmPassword, captchaId, captchaAnswer } = req.body || {};

    if (!verifyCaptchaChallenge(captchaId, captchaAnswer)) {
      return res.status(400).json({
        success: false,
        requireCaptcha: true,
        error: "Mã xác nhận không chính xác hoặc đã hết hạn. Vui lòng nhập mã mới.",
      });
    }

    const nameCheck = validateFullName(fullName);
    if (!nameCheck.valid) {
      return res.status(400).json({ success: false, error: nameCheck.error });
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ success: false, error: emailCheck.error });
    }

    const phoneCheck = validateVietnamPhone(phone, { required: false });
    if (!phoneCheck.valid) {
      return res.status(400).json({ success: false, error: phoneCheck.error });
    }

    const passwordCheck = validateStrongPassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ success: false, error: passwordCheck.error });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ success: false, error: "Mật khẩu xác nhận không khớp." });
    }

    const cleanEmail = emailCheck.value;
    const [existing] = await pool.query(`SELECT id FROM users WHERE email = ? LIMIT 1`, [cleanEmail]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        error: "Email này đã được đăng ký. Vui lòng dùng email khác.",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const newId = uuidv4();
    const cleanName = nameCheck.value;
    const cleanPhone = phoneCheck.value;

    await pool.query(
      `INSERT INTO users (id, email, password_hash, full_name, phone, role, auth_provider)
       VALUES (?, ?, ?, ?, ?, 'CUSTOMER', 'LOCAL')`,
      [newId, cleanEmail, passwordHash, cleanName, cleanPhone]
    );

    const userPayload = {
      userId: newId,
      email: cleanEmail,
      fullName: cleanName,
      role: "CUSTOMER",
      phone: cleanPhone,
      authProvider: "LOCAL",
      avatarUrl: null,
    };

    const token = signToken(userPayload);

    return res.status(201).json({
      success: true,
      token,
      user: {
        id: newId,
        ...userPayload,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Lỗi register:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi đăng ký tài khoản." });
  }
}

/**
 * GET /api/auth/me
 */
export async function getMe(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT id, email, full_name, phone, role, auth_provider, avatar_url, password_hash IS NOT NULL AS has_password, created_at
       FROM users WHERE id = ? LIMIT 1`,
      [req.user.userId]
    );

    const user = rows[0];
    if (!user) {
      return res.status(404).json({ success: false, error: "Tài khoản không tồn tại." });
    }

    let photographerId = null;
    if (user.role === "PHOTOGRAPHER") {
      const [pRows] = await pool.query(`SELECT id FROM photographers WHERE user_id = ? LIMIT 1`, [user.id]);
      photographerId = pRows[0]?.id || null;
    }

    return res.json({
      success: true,
      user: {
        id: user.id,
        userId: user.id,
        email: user.email,
        fullName: user.full_name,
        phone: user.phone,
        role: user.role,
        authProvider: user.auth_provider || "LOCAL",
        avatarUrl: user.avatar_url || null,
        hasPassword: Boolean(user.has_password),
        photographerId,
        createdAt: user.created_at,
      },
    });
  } catch (error) {
    console.error("Lỗi getMe:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi lấy thông tin tài khoản." });
  }
}

/**
 * PUT /api/auth/profile
 */
export async function updateProfile(req, res) {
  try {
    const userId = req.user.userId;
    const [rows] = await pool.query(
      `SELECT id, email, role, auth_provider, avatar_url FROM users WHERE id = ? LIMIT 1`,
      [userId]
    );
    const targetUser = rows[0];

    if (!targetUser) {
      return res.status(404).json({ success: false, error: "Tài khoản người dùng không tồn tại." });
    }
    if (targetUser.role === "ADMIN") {
      return res.status(403).json({
        success: false,
        error: "Tài khoản Quản trị viên (Admin) được thiết lập cố định bảo mật, không thể chỉnh sửa thông tin.",
      });
    }

    const nameCheck = validateFullName(req.body.fullName);
    if (!nameCheck.valid) {
      return res.status(400).json({ success: false, error: nameCheck.error });
    }
    const phoneCheck = validateVietnamPhone(req.body.phone, { required: false });
    if (!phoneCheck.valid) {
      return res.status(400).json({ success: false, error: phoneCheck.error });
    }

    const fullName = nameCheck.value;
    const phone = phoneCheck.value;

    await pool.query(`UPDATE users SET full_name = ?, phone = ? WHERE id = ?`, [fullName, phone, userId]);

    let photographerId = null;
    if (targetUser.role === "PHOTOGRAPHER") {
      const [pRows] = await pool.query(`SELECT id FROM photographers WHERE user_id = ? LIMIT 1`, [userId]);
      photographerId = pRows[0]?.id || null;
    }

    const userPayload = {
      userId,
      email: targetUser.email,
      fullName,
      role: targetUser.role,
      phone,
      authProvider: targetUser.auth_provider || "LOCAL",
      avatarUrl: targetUser.avatar_url || null,
      photographerId,
    };
    const token = signToken(userPayload);

    return res.json({
      success: true,
      message: "Cập nhật hồ sơ cá nhân thành công!",
      token,
      user: { id: userId, ...userPayload },
    });
  } catch (error) {
    console.error("Lỗi updateProfile:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật hồ sơ." });
  }
}

/**
 * PUT /api/auth/change-password
 */
export async function changePassword(req, res) {
  try {
    const userId = req.user.userId;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    const [rows] = await pool.query(`SELECT id, password_hash FROM users WHERE id = ? LIMIT 1`, [userId]);
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ success: false, error: "Tài khoản không tồn tại." });
    }

    if (!user.password_hash) {
      return res.status(400).json({
        success: false,
        error: "Tài khoản này đang đăng nhập bằng Google nên không cần đổi mật khẩu trên hệ thống.",
      });
    }

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, error: "Vui lòng nhập đầy đủ các trường mật khẩu." });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        success: false,
        error: "Mật khẩu mới phải có ít nhất 8 ký tự, bao gồm cả chữ cái và chữ số.",
      });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, error: "Mật khẩu xác nhận không khớp với mật khẩu mới." });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ success: false, error: "Mật khẩu mới không được trùng với mật khẩu hiện tại." });
    }

    const isValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValid) {
      return res.status(400).json({ success: false, error: "Mật khẩu hiện tại không chính xác." });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);
    await pool.query(
      `UPDATE users SET password_hash = ?, password_changed_at = NOW(3) WHERE id = ?`,
      [passwordHash, userId]
    );

    // Cấp JWT mới cho phiên hiện tại trong khi mọi JWT cũ trên thiết bị khác bị thu hồi tức thì
    const [freshRows] = await pool.query(
      `SELECT id, email, full_name, phone, role, auth_provider, avatar_url FROM users WHERE id = ? LIMIT 1`,
      [userId]
    );
    const fresh = freshRows[0];
    const freshToken = fresh
      ? signToken({
          userId: fresh.id,
          email: fresh.email,
          fullName: fresh.full_name,
          role: fresh.role,
          phone: fresh.phone,
          authProvider: fresh.auth_provider || "LOCAL",
          avatarUrl: fresh.avatar_url || null,
        })
      : null;

    return res.json({
      success: true,
      token: freshToken,
      message: "Đổi mật khẩu thành công! Các phiên đăng nhập cũ trên thiết bị khác đã được tự động đăng xuất.",
    });
  } catch (error) {
    console.error("Lỗi changePassword:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi đổi mật khẩu." });
  }
}

function hashResetOtp(email, otp) {
  return crypto
    .createHash("sha256")
    .update(`reset:${String(email).toLowerCase().trim()}:${String(otp).trim()}`)
    .digest("hex");
}

/**
 * POST /api/auth/forgot-password
 * Chuẩn OWASP Hướng A:
 * - Bắt buộc CAPTCHA SVG + Rate Limit.
 * - Phản hồi trung tính chống dò email (Anti-Enumeration).
 * - Tài khoản LOCAL: sinh OTP 6 số, lưu SHA-256 hash (hạn 15 phút), gửi qua Nodemailer.
 * - Tài khoản thuần Google (password_hash = NULL): gửi email nhắc dùng "Tiếp tục với Google".
 * - Tài khoản ADMIN: không cho tự reset qua form công khai.
 */
export async function forgotPassword(req, res) {
  try {
    const { email, captchaId, captchaAnswer } = req.body || {};

    if (!verifyCaptchaChallenge(captchaId, captchaAnswer)) {
      return res.status(400).json({
        success: false,
        requireCaptcha: true,
        error: "Mã xác nhận không chính xác hoặc đã hết hạn. Vui lòng nhập mã mới.",
      });
    }

    const cleanEmail = String(email || "").toLowerCase().trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        error: "Vui lòng nhập địa chỉ email hợp lệ.",
      });
    }

    const neutralMessage =
      "Nếu email tồn tại trong hệ thống, Bơ Studio đã gửi hướng dẫn khôi phục mật khẩu tới hộp thư của bạn.";

    const [rows] = await pool.query(
      `SELECT id, email, full_name, role, password_hash FROM users WHERE email = ? LIMIT 1`,
      [cleanEmail]
    );
    const user = rows[0];

    if (!user || user.role === "ADMIN") {
      return res.json({ success: true, message: neutralMessage });
    }

    // Hướng A: Tài khoản thuần Google (chưa có password_hash) -> gửi email nhắc đăng nhập bằng Google
    if (!user.password_hash) {
      sendStudioEmail({
        to: user.email,
        subject: "[Bơ Studio] Hướng dẫn đăng nhập tài khoản Google của bạn",
        html: getGoogleAccountResetNoticeEmail({ fullName: user.full_name }),
      }).catch((err) => console.warn("[Email Notice] Lỗi gửi mail nhắc Google:", err?.message));

      return res.json({ success: true, message: neutralMessage });
    }

    // Sinh OTP 6 chữ số an toàn mật mã, lưu SHA-256 hash + hạn 15 phút
    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashResetOtp(user.email, otp);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await pool.query(
      `UPDATE users SET reset_token_hash = ?, reset_token_expires = ? WHERE id = ?`,
      [otpHash, expiresAt, user.id]
    );

    const mailRes = await sendStudioEmail({
      to: user.email,
      subject: `[Bơ Studio] Mã xác thực khôi phục mật khẩu: ${otp}`,
      html: getPasswordResetOtpEmail({ fullName: user.full_name, otp, expiresMinutes: 15 }),
      text: `Mã OTP khôi phục mật khẩu Bơ Studio của bạn là: ${otp} (có hiệu lực trong 15 phút).`,
    });

    if (mailRes?.mocked && process.env.NODE_ENV !== "production") {
      console.log(`[DEV OTP FALLBACK] Email: ${user.email} | Mã OTP 6 số: ${otp} (hạn 15 phút)`);
    }

    return res.json({ success: true, message: neutralMessage });
  } catch (error) {
    console.error("Lỗi forgotPassword:", error);
    return res.status(500).json({ success: false, error: "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại sau." });
  }
}

/**
 * POST /api/auth/reset-password
 * Xác thực OTP 6 số bằng timingSafeEqual, cập nhật mật khẩu mạnh mới,
 * xóa OTP (dùng 1 lần) và thu hồi tức thì toàn bộ JWT cũ qua password_changed_at.
 */
export async function resetPassword(req, res) {
  try {
    const { email, otp, newPassword, confirmPassword } = req.body || {};
    const cleanEmail = String(email || "").toLowerCase().trim();
    const cleanOtp = String(otp || "").trim();

    if (!cleanEmail || !cleanOtp || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        error: "Vui lòng nhập đầy đủ Email, mã OTP 6 số và mật khẩu mới.",
      });
    }
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({
        success: false,
        error: "Mã OTP phải gồm đúng 6 chữ số.",
      });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        success: false,
        error: "Mật khẩu mới phải có ít nhất 8 ký tự, bao gồm cả chữ cái và chữ số.",
      });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        error: "Mật khẩu xác nhận không khớp với mật khẩu mới.",
      });
    }

    const [rows] = await pool.query(
      `SELECT id, email, full_name, role, reset_token_hash, reset_token_expires
       FROM users WHERE email = ? LIMIT 1`,
      [cleanEmail]
    );
    const user = rows[0];

    if (
      !user ||
      user.role === "ADMIN" ||
      !user.reset_token_hash ||
      !user.reset_token_expires ||
      new Date(user.reset_token_expires).getTime() <= Date.now()
    ) {
      return res.status(400).json({
        success: false,
        error: "Mã OTP không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.",
      });
    }

    const providedHash = hashResetOtp(user.email, cleanOtp);
    const bufA = Buffer.from(providedHash);
    const bufB = Buffer.from(user.reset_token_hash);
    const isMatch = bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        error: "Mã OTP không chính xác. Vui lòng kiểm tra lại hộp thư của bạn.",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await pool.query(
      `UPDATE users
       SET password_hash = ?,
           password_changed_at = NOW(3),
           reset_token_hash = NULL,
           reset_token_expires = NULL
       WHERE id = ?`,
      [passwordHash, user.id]
    );

    recordAuditLog({
      actor: { userId: user.id, fullName: user.full_name, role: user.role },
      action: "RESET_PASSWORD",
      entityType: "USER",
      entityId: user.id,
      summary: `Đặt lại mật khẩu thành công qua OTP email và thu hồi các phiên đăng nhập cũ.`,
    });

    return res.json({
      success: true,
      message: "Đặt lại mật khẩu thành công! Mời bạn đăng nhập bằng mật khẩu mới.",
    });
  } catch (error) {
    console.error("Lỗi resetPassword:", error);
    return res.status(500).json({ success: false, error: "Lỗi máy chủ khi đặt lại mật khẩu." });
  }
}
