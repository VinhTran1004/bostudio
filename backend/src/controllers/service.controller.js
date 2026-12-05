/**
 * @file backend/src/controllers/service.controller.js
 * @description RESTful API quản lý Gói Dịch vụ (bảng goi_dich_vu).
 */

import { v4 as uuidv4 } from "uuid";
import { pool } from "../config/db.js";
import { deleteUploadedFile } from "../utils/fileStorage.js";
import { generateUniqueSlug } from "../utils/slug.js";

export async function getServices(req, res) {
  try {
    const [services] = await pool.query(
      `SELECT s.*,
        (SELECT COUNT(*) FROM chu_de_chup c WHERE c.ma_goi_dich_vu = s.ma_goi_dich_vu) AS concepts_count,
        (SELECT COUNT(*) FROM don_dat_lich b WHERE b.ma_goi_dich_vu = s.ma_goi_dich_vu) AS bookings_count,
        (SELECT COUNT(*) FROM danh_gia r WHERE r.ma_goi_dich_vu = s.ma_goi_dich_vu) AS review_count,
        (SELECT ROUND(AVG(r.diem_dich_vu), 1) FROM danh_gia r WHERE r.ma_goi_dich_vu = s.ma_goi_dich_vu) AS avg_rating
       FROM goi_dich_vu s
       ORDER BY s.ngay_tao ASC`
    );

    const [concepts] = await pool.query(`SELECT * FROM chu_de_chup ORDER BY ngay_tao ASC`);

    const conceptsByService = {};
    for (const c of concepts) {
      if (!conceptsByService[c.ma_goi_dich_vu]) conceptsByService[c.ma_goi_dich_vu] = [];
      conceptsByService[c.ma_goi_dich_vu].push({
        id: c.ma_chu_de_chup,
        slug: c.duong_dan || c.ma_chu_de_chup,
        serviceId: c.ma_goi_dich_vu,
        name: c.ten_chu_de,
        description: c.mo_ta,
        location: c.dia_diem,
        extraPrice: Number(c.phu_thu),
        imageUrl: c.anh_minh_hoa,
        createdAt: c.ngay_tao,
      });
    }

    const data = services.map((s) => ({
      id: s.ma_goi_dich_vu,
      slug: s.duong_dan || s.ma_goi_dich_vu,
      name: s.ten_goi,
      description: s.mo_ta,
      duration: s.thoi_luong,
      basePrice: Number(s.gia_co_ban),
      includedRetouchCount: Number(s.so_anh_chinh_sua_mac_dinh ?? 10),
      extraRetouchPrice: Number(s.phi_chinh_sua_them ?? 50000),
      imageUrl: s.anh_bia,
      createdAt: s.ngay_tao,
      conceptsCount: Number(s.concepts_count),
      bookingsCount: Number(s.bookings_count),
      reviewCount: Number(s.review_count || 0),
      avgRating: s.avg_rating ? Number(s.avg_rating) : 0,
      concepts: conceptsByService[s.ma_goi_dich_vu] || [],
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getServices:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách dịch vụ." });
  }
}

export async function getServiceById(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT s.*,
        (SELECT COUNT(*) FROM danh_gia r WHERE r.ma_goi_dich_vu = s.ma_goi_dich_vu) AS review_count,
        (SELECT ROUND(AVG(r.diem_dich_vu), 1) FROM danh_gia r WHERE r.ma_goi_dich_vu = s.ma_goi_dich_vu) AS avg_rating
       FROM goi_dich_vu s WHERE s.duong_dan = ? OR s.ma_goi_dich_vu = ? LIMIT 1`,
      [id, id]
    );
    const s = rows[0];
    if (!s) return res.status(404).json({ success: false, error: "Không tìm thấy gói dịch vụ." });

    const [concepts] = await pool.query(
      `SELECT * FROM chu_de_chup WHERE ma_goi_dich_vu = ? ORDER BY ngay_tao ASC`,
      [s.ma_goi_dich_vu]
    );

    return res.json({
      success: true,
      data: {
        id: s.ma_goi_dich_vu,
        slug: s.duong_dan || s.ma_goi_dich_vu,
        name: s.ten_goi,
        description: s.mo_ta,
        duration: s.thoi_luong,
        basePrice: Number(s.gia_co_ban),
        includedRetouchCount: Number(s.so_anh_chinh_sua_mac_dinh ?? 10),
        extraRetouchPrice: Number(s.phi_chinh_sua_them ?? 50000),
        imageUrl: s.anh_bia,
        reviewCount: Number(s.review_count || 0),
        avgRating: s.avg_rating ? Number(s.avg_rating) : 0,
        createdAt: s.ngay_tao,
        concepts: concepts.map((c) => ({
          id: c.ma_chu_de_chup,
          slug: c.duong_dan || c.ma_chu_de_chup,
          serviceId: c.ma_goi_dich_vu,
          serviceSlug: s.duong_dan || s.ma_goi_dich_vu,
          name: c.ten_chu_de,
          description: c.mo_ta,
          location: c.dia_diem,
          extraPrice: Number(c.phu_thu),
          imageUrl: c.anh_minh_hoa,
          createdAt: c.ngay_tao,
        })),
      },
    });
  } catch (error) {
    console.error("Lỗi getServiceById:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy chi tiết dịch vụ." });
  }
}

export async function createService(req, res) {
  try {
    const { name, description, duration, basePrice, imageUrl, includedRetouchCount, extraRetouchPrice } = req.body;
    if (!String(name || "").trim()) {
      return res.status(400).json({ success: false, error: "Tên dịch vụ không được để trống." });
    }
    if (Number(basePrice) < 0) {
      return res.status(400).json({ success: false, error: "Giá cơ bản không hợp lệ." });
    }

    const id = uuidv4();
    const cleanName = String(name).trim();
    const slug = await generateUniqueSlug(pool, "goi_dich_vu", cleanName);
    await pool.query(
      `INSERT INTO goi_dich_vu (ma_goi_dich_vu, duong_dan, ten_goi, mo_ta, thoi_luong, gia_co_ban, so_anh_chinh_sua_mac_dinh, phi_chinh_sua_them, anh_bia)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        slug,
        cleanName,
        String(description || "").trim(),
        String(duration || "").trim(),
        Number(basePrice) || 0,
        Math.max(1, Number(includedRetouchCount) || 10),
        Math.max(0, Number(extraRetouchPrice) || 50000),
        imageUrl || null,
      ]
    );

    return res.status(201).json({
      success: true,
      message: `Thêm dịch vụ "${cleanName}" thành công!`,
      data: { id, slug },
    });
  } catch (error) {
    console.error("Lỗi createService:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tạo dịch vụ." });
  }
}

export async function updateService(req, res) {
  try {
    const { id } = req.params;
    const { name, description, duration, basePrice, imageUrl, includedRetouchCount, extraRetouchPrice } = req.body;

    const [oldRows] = await pool.query(`SELECT anh_bia FROM goi_dich_vu WHERE ma_goi_dich_vu = ? LIMIT 1`, [id]);
    if (oldRows.length === 0) return res.status(404).json({ success: false, error: "Dịch vụ không tồn tại." });

    const cleanName = String(name || "").trim();
    const slug = await generateUniqueSlug(pool, "goi_dich_vu", cleanName, id);
    await pool.query(
      `UPDATE goi_dich_vu SET duong_dan = ?, ten_goi = ?, mo_ta = ?, thoi_luong = ?, gia_co_ban = ?, so_anh_chinh_sua_mac_dinh = ?, phi_chinh_sua_them = ?, anh_bia = ? WHERE ma_goi_dich_vu = ?`,
      [
        slug,
        cleanName,
        String(description || "").trim(),
        String(duration || "").trim(),
        Number(basePrice) || 0,
        Math.max(1, Number(includedRetouchCount) || 10),
        Math.max(0, Number(extraRetouchPrice) || 50000),
        imageUrl || null,
        id,
      ]
    );

    if (oldRows[0].anh_bia && imageUrl && oldRows[0].anh_bia !== imageUrl) {
      await deleteUploadedFile(oldRows[0].anh_bia);
    }

    return res.json({ success: true, message: `Cập nhật dịch vụ "${cleanName}" thành công!` });
  } catch (error) {
    console.error("Lỗi updateService:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật dịch vụ." });
  }
}

export async function deleteService(req, res) {
  try {
    const { id } = req.params;
    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM don_dat_lich WHERE ma_goi_dich_vu = ?`, [id]);
    const bookingsCount = Number(countRows[0]?.cnt || 0);

    if (bookingsCount > 0) {
      return res.status(400).json({
        success: false,
        error: `Không thể xóa: Dịch vụ này đang gắn với ${bookingsCount} đơn đặt lịch trong hệ thống.`,
      });
    }

    const [existing] = await pool.query(`SELECT anh_bia FROM goi_dich_vu WHERE ma_goi_dich_vu = ? LIMIT 1`, [id]);
    await pool.query(`DELETE FROM goi_dich_vu WHERE ma_goi_dich_vu = ?`, [id]);

    if (existing[0]?.anh_bia) await deleteUploadedFile(existing[0].anh_bia);

    return res.json({ success: true, message: "Đã xóa dịch vụ thành công." });
  } catch (error) {
    console.error("Lỗi deleteService:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xóa dịch vụ." });
  }
}
