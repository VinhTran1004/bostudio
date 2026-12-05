/**
 * @file backend/src/controllers/photographer.controller.js
 * @description RESTful API quản lý Nhiếp ảnh gia & Lịch nghỉ phép (bảng nhiep_anh_gia, lich_nghi_phep).
 */

import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { pool, withTransaction, withScheduleLock } from "../config/db.js";
import { deleteUploadedFile } from "../utils/fileStorage.js";
import { autoCancelExpiredBookings, ACTIVE_BOOKING_CONDITION } from "../utils/scheduling.js";
import { recordAuditLog } from "../utils/realtime.js";
import { generateUniqueSlug } from "../utils/slug.js";

export async function getPhotographers(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT p.*,
        u.email AS account_email,
        (SELECT COUNT(*) FROM don_dat_lich b WHERE b.ma_nhiep_anh_gia = p.ma_nhiep_anh_gia) AS bookings_count,
        (SELECT COUNT(*) FROM danh_gia r WHERE r.ma_nhiep_anh_gia = p.ma_nhiep_anh_gia) AS review_count,
        (SELECT ROUND(AVG(r.diem_nhiep_anh_gia), 1) FROM danh_gia r WHERE r.ma_nhiep_anh_gia = p.ma_nhiep_anh_gia) AS avg_rating
       FROM nhiep_anh_gia p
       LEFT JOIN nguoi_dung u ON u.ma_nguoi_dung = p.ma_nguoi_dung
       ORDER BY p.so_nam_kinh_nghiem DESC, p.ho_ten ASC`
    );

    const data = rows.map((p) => ({
      id: p.ma_nhiep_anh_gia,
      slug: p.duong_dan || p.ma_nhiep_anh_gia,
      fullName: p.ho_ten,
      specialty: p.so_truong,
      experienceYears: Number(p.so_nam_kinh_nghiem),
      avatarUrl: p.anh_dai_dien,
      bio: p.gioi_thieu,
      userId: p.ma_nguoi_dung || null,
      accountEmail: p.account_email || null,
      bookingsCount: Number(p.bookings_count),
      reviewCount: Number(p.review_count || 0),
      avgRating: p.avg_rating ? Number(p.avg_rating) : 0,
      createdAt: p.ngay_tao,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getPhotographers:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách nhiếp ảnh gia." });
  }
}

export async function getPhotographerLeaves(req, res) {
  try {
    const { date, photographerId } = req.query;
    let sql = `
      SELECT pl.ma_lich_nghi_phep, pl.ma_nhiep_anh_gia, pl.ngay_nghi, pl.ly_do, p.ho_ten AS photographer_name
      FROM lich_nghi_phep pl
      INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = pl.ma_nhiep_anh_gia
      WHERE 1=1
    `;
    const params = [];

    if (date) {
      sql += ` AND pl.ngay_nghi = ?`;
      params.push(date);
    }
    if (photographerId) {
      sql += ` AND pl.ma_nhiep_anh_gia = ?`;
      params.push(photographerId);
    }

    sql += ` ORDER BY pl.ngay_nghi ASC`;

    const [rows] = await pool.query(sql, params);
    const isStaff = ["ADMIN", "PHOTOGRAPHER"].includes(req.user?.role);
    const data = rows.map((l) => ({
      id: l.ma_lich_nghi_phep,
      photographerId: l.ma_nhiep_anh_gia,
      photographerName: l.photographer_name,
      date:
        typeof l.ngay_nghi === "string"
          ? l.ngay_nghi.slice(0, 10)
          : new Date(l.ngay_nghi).toISOString().split("T")[0],
      reason: isStaff ? l.ly_do : null,
    }));

    return res.json({
      success: true,
      data,
      photographerIds: data.map((l) => l.photographerId),
    });
  } catch (error) {
    console.error("Lỗi getPhotographerLeaves:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy lịch nghỉ phép." });
  }
}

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
    const slug = await generateUniqueSlug(pool, "nhiep_anh_gia", cleanName);
    await pool.query(
      `INSERT INTO nhiep_anh_gia (ma_nhiep_anh_gia, duong_dan, ho_ten, so_truong, so_nam_kinh_nghiem, anh_dai_dien, gioi_thieu) VALUES (?, ?, ?, ?, ?, ?, ?)`,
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

export async function updatePhotographer(req, res) {
  try {
    const { id } = req.params;
    const { fullName, specialty, experienceYears, avatarUrl, bio } = req.body;

    const cleanName = String(fullName || "").trim();
    const slug = await generateUniqueSlug(pool, "nhiep_anh_gia", cleanName, id);
    await pool.query(
      `UPDATE nhiep_anh_gia SET duong_dan = ?, ho_ten = ?, so_truong = ?, so_nam_kinh_nghiem = ?, anh_dai_dien = ?, gioi_thieu = ? WHERE ma_nhiep_anh_gia = ?`,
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
      message: `Cập nhật thông tin thợ ảnh "${cleanName}" thành công!`,
    });
  } catch (error) {
    console.error("Lỗi updatePhotographer:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật thợ ảnh." });
  }
}

export async function deletePhotographer(req, res) {
  try {
    const { id } = req.params;
    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM don_dat_lich WHERE ma_nhiep_anh_gia = ?`, [id]);
    const bookingsCount = Number(countRows[0]?.cnt || 0);

    if (bookingsCount > 0) {
      return res.status(400).json({
        success: false,
        error: `Không thể xóa: Thợ ảnh này đang phụ trách ${bookingsCount} đơn đặt lịch trong hệ thống.`,
      });
    }

    const [existing] = await pool.query(
      `SELECT anh_dai_dien FROM nhiep_anh_gia WHERE ma_nhiep_anh_gia = ? LIMIT 1`,
      [id]
    );
    await pool.query(`DELETE FROM nhiep_anh_gia WHERE ma_nhiep_anh_gia = ?`, [id]);

    if (existing[0]?.anh_dai_dien) {
      await deleteUploadedFile(existing[0].anh_dai_dien);
    }

    return res.json({ success: true, message: "Đã xóa thợ ảnh thành công." });
  } catch (error) {
    console.error("Lỗi deletePhotographer:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xóa thợ ảnh." });
  }
}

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
        `SELECT COUNT(*) AS cnt FROM don_dat_lich b WHERE b.ma_nhiep_anh_gia = ? AND b.ngay_chup = ? AND ${ACTIVE_BOOKING_CONDITION} FOR UPDATE`,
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
        `INSERT INTO lich_nghi_phep (ma_lich_nghi_phep, ma_nhiep_anh_gia, ngay_nghi, ly_do) VALUES (?, ?, ?, ?)`,
        [id, photographerId, date, reason ? String(reason).trim() : "Nghỉ phép cá nhân"]
      );
    });

    const [pRows] = await pool.query(`SELECT ho_ten FROM nhiep_anh_gia WHERE ma_nhiep_anh_gia = ? LIMIT 1`, [
      photographerId,
    ]);
    return res.status(201).json({
      success: true,
      message: `Đã đăng ký ngày nghỉ phép (${date}) cho thợ ảnh "${pRows[0]?.ho_ten || ""}" thành công!`,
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

export async function deletePhotographerLeave(req, res) {
  try {
    const { leaveId } = req.params;
    await pool.query(`DELETE FROM lich_nghi_phep WHERE ma_lich_nghi_phep = ?`, [leaveId]);
    return res.json({ success: true, message: "Đã hủy ngày nghỉ phép thành công." });
  } catch (error) {
    console.error("Lỗi deletePhotographerLeave:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi hủy ngày nghỉ." });
  }
}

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

    const [pRows] = await pool.query(
      `SELECT ma_nhiep_anh_gia, ho_ten, ma_nguoi_dung, anh_dai_dien FROM nhiep_anh_gia WHERE ma_nhiep_anh_gia = ? LIMIT 1`,
      [photographerId]
    );
    const photographer = pRows[0];
    if (!photographer) {
      return res.status(404).json({ success: false, error: "Không tìm thấy hồ sơ nhiếp ảnh gia." });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(cleanPassword, salt);

    let linkedUserId = photographer.ma_nguoi_dung;

    await withTransaction(async (conn) => {
      if (linkedUserId) {
        const [dup] = await conn.query(
          `SELECT ma_nguoi_dung FROM nguoi_dung WHERE email = ? AND ma_nguoi_dung <> ? LIMIT 1`,
          [cleanEmail, linkedUserId]
        );
        if (dup.length > 0) {
          const err = new Error("Email này đã được sử dụng bởi tài khoản khác.");
          err.statusCode = 409;
          throw err;
        }
        await conn.query(
          `UPDATE nguoi_dung SET email = ?, mat_khau_ma_hoa = ?, vai_tro = 'PHOTOGRAPHER', ho_ten = ? WHERE ma_nguoi_dung = ?`,
          [cleanEmail, passwordHash, photographer.ho_ten, linkedUserId]
        );
      } else {
        const [dup] = await conn.query(`SELECT ma_nguoi_dung FROM nguoi_dung WHERE email = ? LIMIT 1`, [cleanEmail]);
        if (dup.length > 0) {
          const err = new Error("Email này đã tồn tại trong hệ thống. Vui lòng chọn email riêng cho thợ ảnh.");
          err.statusCode = 409;
          throw err;
        }
        linkedUserId = uuidv4();
        await conn.query(
          `INSERT INTO nguoi_dung (ma_nguoi_dung, email, mat_khau_ma_hoa, ho_ten, vai_tro, nguon_dang_nhap, anh_dai_dien)
           VALUES (?, ?, ?, ?, 'PHOTOGRAPHER', 'LOCAL', ?)`,
          [linkedUserId, cleanEmail, passwordHash, photographer.ho_ten, photographer.anh_dai_dien || null]
        );
        await conn.query(`UPDATE nhiep_anh_gia SET ma_nguoi_dung = ? WHERE ma_nhiep_anh_gia = ?`, [
          linkedUserId,
          photographerId,
        ]);
      }
    });

    recordAuditLog({
      actor: req.user,
      action: "PROVISION_PHOTOGRAPHER_ACCOUNT",
      entityType: "PHOTOGRAPHER",
      entityId: photographerId,
      summary: `Admin cấp/cập nhật tài khoản đăng nhập (${cleanEmail}) cho nhiếp ảnh gia ${photographer.ho_ten}.`,
    });

    return res.status(200).json({
      success: true,
      message: `Đã cấp tài khoản đăng nhập (${cleanEmail}) cho nhiếp ảnh gia ${photographer.ho_ten}!`,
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
