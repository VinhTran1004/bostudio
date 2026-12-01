/**
 * @file backend/src/controllers/photographer.controller.js
 * @description RESTful API quản lý Nhiếp ảnh gia & Lịch nghỉ phép (Public + Admin).
 */

import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { pool, withTransaction, withScheduleLock } from "../config/db.js";
import { deleteUploadedFile } from "../utils/fileStorage.js";
import { autoCancelExpiredBookings } from "../utils/scheduling.js";
import { recordAuditLog } from "../utils/realtime.js";
import { generateUniqueSlug } from "../utils/slug.js";

/**
 * GET /api/photographers
 */
export async function getPhotographers(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT p.*,
        u.email AS account_email,
        (SELECT COUNT(*) FROM bookings b WHERE b.photographer_id = p.id) AS bookings_count,
        (SELECT COUNT(*) FROM reviews r WHERE r.photographer_id = p.id) AS review_count,
        (SELECT ROUND(AVG(r.photographer_rating), 1) FROM reviews r WHERE r.photographer_id = p.id) AS avg_rating
       FROM photographers p
       LEFT JOIN users u ON u.id = p.user_id
       ORDER BY p.experience_years DESC, p.full_name ASC`
    );

    const data = rows.map((p) => ({
      id: p.id,
      slug: p.slug || p.id,
      fullName: p.full_name,
      specialty: p.specialty,
      experienceYears: Number(p.experience_years),
      avatarUrl: p.avatar_url,
      bio: p.bio,
      userId: p.user_id || null,
      accountEmail: p.account_email || null,
      bookingsCount: Number(p.bookings_count),
      reviewCount: Number(p.review_count || 0),
      avgRating: p.avg_rating ? Number(p.avg_rating) : 0,
      createdAt: p.created_at,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getPhotographers:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách nhiếp ảnh gia." });
  }
}

/**
 * GET /api/photographers/leaves?date=YYYY-MM-DD&photographerId=...
 */
export async function getPhotographerLeaves(req, res) {
  try {
    const { date, photographerId } = req.query;
    let sql = `
      SELECT pl.id, pl.photographer_id, pl.date, pl.reason, p.full_name AS photographer_name
      FROM photographer_leaves pl
      INNER JOIN photographers p ON p.id = pl.photographer_id
      WHERE 1=1
    `;
    const params = [];

    if (date) {
      sql += `AND pl.date = ?`;
      params.push(date);
    }
    if (photographerId) {
      sql += `AND pl.photographer_id = ?`;
      params.push(photographerId);
    }

    sql += `ORDER BY pl.date ASC`;

    const [rows] = await pool.query(sql, params);
    const data = rows.map((l) => ({
      id: l.id,
      photographerId: l.photographer_id,
      photographerName: l.photographer_name,
      date: typeof l.date === "string" ? l.date.slice(0, 10) : new Date(l.date).toISOString().split("T")[0],
      reason: l.reason,
    }));

    return res.json({
      success: true,
      data,
      photographerIds: data.map((l) =>l.photographerId),
    });
  } catch (error) {
    console.error("Lỗi getPhotographerLeaves:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy lịch nghỉ phép." });
  }
}

/**
 * POST /api/admin/photographers
 */
export async function createPhotographer(req, res) {
  try {
    const { fullName, specialty, experienceYears, avatarUrl, bio } = req.body;
    if (!String(fullName || "").trim()) {
      return res.status(400).json({ success: false, error: "Họ tên thợ ảnh không được để trống." });
    }
    if (!avatarUrl) {
      return res.status(400).json({ success: false, error: "Vui lòng tải ảnh đại diện thợ ảnh." });
    }

    const id = uuidv4();
    const cleanName = String(fullName).trim();
    const slug = await generateUniqueSlug(pool, "photographers", cleanName);
    await pool.query(
      `INSERT INTO photographers (id, slug, full_name, specialty, experience_years, avatar_url, bio) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        slug,
        cleanName,
        String(specialty || "").trim(),
        Number(experienceYears) || 1,
        avatarUrl,
        bio ? String(bio).trim() : null,
      ]
    );

    return res.status(201).json({
      success: true,
      message: `Thêm thợ ảnh "${cleanName}" thành công!`,
      data: { id, slug },
    });
  } catch (error) {
    console.error("Lỗi createPhotographer:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi thêm thợ ảnh." });
  }
}

/**
 * PUT /api/admin/photographers/:id
 */
export async function updatePhotographer(req, res) {
  try {
    const { id } = req.params;
    const { fullName, specialty, experienceYears, avatarUrl, bio } = req.body;

    const cleanName = String(fullName || "").trim();
    const slug = await generateUniqueSlug(pool, "photographers", cleanName, id);
    await pool.query(
      `UPDATE photographers SET slug = ?, full_name = ?, specialty = ?, experience_years = ?, avatar_url = ?, bio = ? WHERE id = ?`,
      [
        slug,
        cleanName,
        String(specialty || "").trim(),
        Number(experienceYears) || 1,
        avatarUrl,
        bio ? String(bio).trim() : null,
        id,
      ]
    );

    return res.json({
      success: true,
      message: `Cập nhật thông tin thợ ảnh "${String(fullName || "").trim()}"thành công!`,
    });
  } catch (error) {
    console.error("Lỗi updatePhotographer:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật thợ ảnh." });
  }
}

/**
 * DELETE /api/admin/photographers/:id
 */
export async function deletePhotographer(req, res) {
  try {
    const { id } = req.params;
    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM bookings WHERE photographer_id = ?`, [id]);
    const bookingsCount = Number(countRows[0]?.cnt || 0);

    if (bookingsCount >0) {
      return res.status(400).json({
        success: false,
        error: `Không thể xóa: Thợ ảnh này đang phụ trách ${bookingsCount} đơn đặt lịch trong hệ thống.`,
      });
    }

    const [existing] = await pool.query(`SELECT avatar_url FROM photographers WHERE id = ? LIMIT 1`, [id]);
    await pool.query(`DELETE FROM photographers WHERE id = ?`, [id]);

    if (existing[0]?.avatar_url) {
      await deleteUploadedFile(existing[0].avatar_url);
    }

    return res.json({ success: true, message: "Đã xóa thợ ảnh thành công." });
  } catch (error) {
    console.error("Lỗi deletePhotographer:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xóa thợ ảnh." });
  }
}

/**
 * POST /api/admin/photographers/leaves
 */
export async function addPhotographerLeave(req, res) {
  try {
    await autoCancelExpiredBookings();
    const { photographerId, date, reason } = req.body;
    if (!photographerId || !date) {
      return res.status(400).json({ success: false, error: "Vui lòng chọn thợ ảnh và ngày nghỉ phép." });
    }

    const id = uuidv4();
    await withScheduleLock(date, async (conn) => {
      const [busyRows] = await conn.query(
        `SELECT COUNT(*) AS cnt FROM bookings WHERE photographer_id = ? AND booking_date = ? AND status <> 'DA_HUY' FOR UPDATE`,
        [photographerId, date]
      );
      const busyCount = Number(busyRows[0]?.cnt || 0);
      if (busyCount > 0) {
        const conflictErr = new Error(
          `Không thể đăng ký nghỉ: Thợ ảnh đã có ${busyCount} lịch chụp trong ngày này. Vui lòng đổi thợ khác cho các ca chụp trước khi duyệt nghỉ.`
        );
        conflictErr.statusCode = 400;
        throw conflictErr;
      }

      await conn.query(
        `INSERT INTO photographer_leaves (id, photographer_id, date, reason) VALUES (?, ?, ?, ?)`,
        [id, photographerId, date, reason ? String(reason).trim() : "Nghỉ phép cá nhân"]
      );
    });

    const [pRows] = await pool.query(`SELECT full_name FROM photographers WHERE id = ? LIMIT 1`, [photographerId]);
    return res.status(201).json({
      success: true,
      message: `Đã đăng ký ngày nghỉ phép (${date}) cho thợ ảnh "${pRows[0]?.full_name || ""}" thành công!`,
      data: { id },
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, error: "Thợ ảnh đã có lịch nghỉ vào ngày này trước đó." });
    }
    if (error?.code === "SCHEDULE_LOCK_TIMEOUT") {
      return res.status(409).json({ success: false, error: error.message });
    }
    console.error("Lỗi addPhotographerLeave:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi đăng ký ngày nghỉ." });
  }
}

/**
 * DELETE /api/admin/photographers/leaves/:leaveId
 */
export async function deletePhotographerLeave(req, res) {
  try {
    const { leaveId } = req.params;
    await pool.query(`DELETE FROM photographer_leaves WHERE id = ?`, [leaveId]);
    return res.json({ success: true, message: "Đã hủy ngày nghỉ phép thành công." });
  } catch (error) {
    console.error("Lỗi deletePhotographerLeave:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi hủy ngày nghỉ." });
  }
}

/**
 * POST /api/admin/photographers/:id/account
 * Admin cấp tài khoản đăng nhập (Email + Mật khẩu) hoặc đặt lại mật khẩu cho hồ sơ Nhiếp ảnh gia.
 */
export async function provisionPhotographerAccount(req, res) {
  try {
    const { id: photographerId } = req.params;
    const { email, password } = req.body || {};

    const cleanEmail = String(email || "").toLowerCase().trim();
    const cleanPassword = String(password || "");

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return res.status(400).json({ success: false, error: "Vui lòng nhập địa chỉ email hợp lệ." });
    }
    if (cleanPassword.length < 6) {
      return res.status(400).json({ success: false, error: "Mật khẩu phải có ít nhất 6 ký tự." });
    }

    const [pRows] = await pool.query(`SELECT id, full_name, user_id, avatar_url FROM photographers WHERE id = ? LIMIT 1`, [photographerId]);
    const photographer = pRows[0];
    if (!photographer) {
      return res.status(404).json({ success: false, error: "Không tìm thấy hồ sơ nhiếp ảnh gia." });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(cleanPassword, salt);

    let linkedUserId = photographer.user_id;

    await withTransaction(async (conn) => {
      if (linkedUserId) {
        // Kiểm tra email mới có bị trùng user khác không
        const [dup] = await conn.query(`SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1`, [cleanEmail, linkedUserId]);
        if (dup.length > 0) {
          const err = new Error("Email này đã được sử dụng bởi tài khoản khác.");
          err.statusCode = 409;
          throw err;
        }
        await conn.query(
          `UPDATE users SET email = ?, password_hash = ?, role = 'PHOTOGRAPHER', full_name = ? WHERE id = ?`,
          [cleanEmail, passwordHash, photographer.full_name, linkedUserId]
        );
      } else {
        const [dup] = await conn.query(`SELECT id FROM users WHERE email = ? LIMIT 1`, [cleanEmail]);
        if (dup.length > 0) {
          const err = new Error("Email này đã tồn tại trong hệ thống. Vui lòng chọn email riêng cho thợ ảnh.");
          err.statusCode = 409;
          throw err;
        }
        linkedUserId = uuidv4();
        await conn.query(
          `INSERT INTO users (id, email, password_hash, full_name, role, auth_provider, avatar_url)
           VALUES (?, ?, ?, ?, 'PHOTOGRAPHER', 'LOCAL', ?)`,
          [linkedUserId, cleanEmail, passwordHash, photographer.full_name, photographer.avatar_url || null]
        );
        await conn.query(`UPDATE photographers SET user_id = ? WHERE id = ?`, [linkedUserId, photographerId]);
      }
    });

    recordAuditLog({
      actor: req.user,
      action: "PROVISION_PHOTOGRAPHER_ACCOUNT",
      entityType: "PHOTOGRAPHER",
      entityId: photographerId,
      summary: `Admin cấp/cập nhật tài khoản đăng nhập (${cleanEmail}) cho nhiếp ảnh gia ${photographer.full_name}.`,
    });

    return res.status(200).json({
      success: true,
      message: `Đã cấp tài khoản đăng nhập (${cleanEmail}) cho nhiếp ảnh gia ${photographer.full_name}!`,
      data: { userId: linkedUserId, email: cleanEmail },
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, error: error.message });
    }
    console.error("Lỗi provisionPhotographerAccount:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cấp tài khoản cho nhiếp ảnh gia." });
  }
}
