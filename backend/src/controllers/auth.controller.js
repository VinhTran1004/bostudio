/**
 * @file backend/src/controllers/auth.controller.js
 * @description RESTful API xử lý Đăng nhập, Đăng ký, Đăng nhập/Đăng ký Google OAuth 2.0,
 * Thông tin tài khoản, Cập nhật hồ sơ & Đổi mật khẩu.
 */

import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { OAuth2Client } from "google-auth-library";
import { pool } from "../config/db.js";
import { signToken } from "../middlewares/auth.middleware.js";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID || "");

/**
 * POST /api/auth/login
 */
export async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: "Vui lòng nhập đầy đủ email và mật khẩu." });
    }

    const [rows] = await pool.query(
      `SELECT id, email, password_hash, full_name, phone, role, auth_provider, avatar_url, created_at
       FROM users WHERE email = ? LIMIT 1`,
      [String(email).toLowerCase().trim()]
    );

    const user = rows[0];
    if (!user) {
      return res.status(401).json({ success: false, error: "Email hoặc mật khẩu không chính xác." });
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
      return res.status(401).json({ success: false, error: "Email hoặc mật khẩu không chính xác." });
    }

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
    const { fullName, email, phone, password, confirmPassword } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ success: false, error: "Vui lòng nhập đầy đủ thông tin bắt buộc." });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ success: false, error: "Mật khẩu xác nhận không khớp." });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, error: "Mật khẩu phải có ít nhất 6 ký tự." });
    }

    const cleanEmail = String(email).toLowerCase().trim();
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
    const cleanName = String(fullName).trim();
    const cleanPhone = phone ? String(phone).trim() : null;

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

    const fullName = String(req.body.fullName || "").trim();
    const phone = req.body.phone ? String(req.body.phone).trim() : null;

    if (!fullName) {
      return res.status(400).json({ success: false, error: "Họ và tên không được để trống." });
    }
    if (phone && !/^(0|\+84)[3|5|7|8|9][0-9]{8}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        error: "Số điện thoại không đúng định dạng (VD: 0901234567).",
      });
    }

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
    if (String(newPassword).length < 6) {
      return res.status(400).json({ success: false, error: "Mật khẩu mới phải có ít nhất 6 ký tự." });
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
    await pool.query(`UPDATE users SET password_hash = ? WHERE id = ?`, [passwordHash, userId]);

    return res.json({
      success: true,
      message: "Đổi mật khẩu thành công! Hãy ghi nhớ mật khẩu mới nhé.",
    });
  } catch (error) {
    console.error("Lỗi changePassword:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi đổi mật khẩu." });
  }
}
