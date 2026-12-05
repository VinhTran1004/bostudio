/**
 * @file backend/src/controllers/concept.controller.js
 * @description RESTful API quản lý Chủ đề chụp / Concept (bảng chu_de_chup).
 */

import { v4 as uuidv4 } from "uuid";
import { pool } from "../config/db.js";
import { deleteUploadedFile } from "../utils/fileStorage.js";
import { generateUniqueSlug } from "../utils/slug.js";

export async function getConcepts(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, s.duong_dan AS service_slug, s.ten_goi AS service_name, s.gia_co_ban AS service_base_price, s.thoi_luong AS service_duration
       FROM chu_de_chup c
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = c.ma_goi_dich_vu
       ORDER BY c.ngay_tao DESC`
    );

    const data = rows.map((c) => ({
      id: c.ma_chu_de_chup,
      slug: c.duong_dan || c.ma_chu_de_chup,
      serviceId: c.ma_goi_dich_vu,
      serviceSlug: c.service_slug || c.ma_goi_dich_vu,
      serviceName: c.service_name,
      serviceBasePrice: Number(c.service_base_price),
      serviceDuration: c.service_duration,
      name: c.ten_chu_de,
      description: c.mo_ta,
      location: c.dia_diem,
      extraPrice: Number(c.phu_thu),
      imageUrl: c.anh_minh_hoa,
      createdAt: c.ngay_tao,
    }));

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi getConcepts:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy danh sách concept." });
  }
}

export async function getConceptById(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT c.*, s.duong_dan AS service_slug, s.ten_goi AS service_name, s.gia_co_ban AS service_base_price, s.thoi_luong AS service_duration, s.mo_ta AS service_description
       FROM chu_de_chup c
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = c.ma_goi_dich_vu
       WHERE c.duong_dan = ? OR c.ma_chu_de_chup = ? LIMIT 1`,
      [id, id]
    );

    const c = rows[0];
    if (!c) {
      return res.status(404).json({ success: false, error: "Không tìm thấy concept." });
    }

    const [relatedRows] = await pool.query(
      `SELECT * FROM chu_de_chup WHERE ma_goi_dich_vu = ? AND ma_chu_de_chup <> ? ORDER BY ngay_tao ASC`,
      [c.ma_goi_dich_vu, c.ma_chu_de_chup]
    );

    return res.json({
      success: true,
      data: {
        id: c.ma_chu_de_chup,
        slug: c.duong_dan || c.ma_chu_de_chup,
        serviceId: c.ma_goi_dich_vu,
        serviceSlug: c.service_slug || c.ma_goi_dich_vu,
        name: c.ten_chu_de,
        description: c.mo_ta,
        location: c.dia_diem,
        extraPrice: Number(c.phu_thu),
        imageUrl: c.anh_minh_hoa,
        createdAt: c.ngay_tao,
        service: {
          id: c.ma_goi_dich_vu,
          slug: c.service_slug || c.ma_goi_dich_vu,
          name: c.service_name,
          basePrice: Number(c.service_base_price),
          duration: c.service_duration,
          description: c.service_description,
        },
        relatedConcepts: relatedRows.map((r) => ({
          id: r.ma_chu_de_chup,
          slug: r.duong_dan || r.ma_chu_de_chup,
          serviceId: r.ma_goi_dich_vu,
          serviceSlug: c.service_slug || c.ma_goi_dich_vu,
          name: r.ten_chu_de,
          description: r.mo_ta,
          location: r.dia_diem,
          extraPrice: Number(r.phu_thu),
          imageUrl: r.anh_minh_hoa,
        })),
      },
    });
  } catch (error) {
    console.error("Lỗi getConceptById:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi lấy chi tiết concept." });
  }
}

export async function createConcept(req, res) {
  try {
    const { serviceId, name, description, extraPrice, imageUrl, location } = req.body;
    if (!String(name || "").trim()) {
      return res.status(400).json({ success: false, error: "Tên concept không được để trống." });
    }
    if (!serviceId) {
      return res.status(400).json({ success: false, error: "Vui lòng chọn gói dịch vụ cha." });
    }
    if (!imageUrl) {
      return res.status(400).json({ success: false, error: "Vui lòng chọn hoặc tải ảnh mẫu concept." });
    }

    const id = uuidv4();
    const cleanName = String(name).trim();
    const slug = await generateUniqueSlug(pool, "chu_de_chup", cleanName);
    await pool.query(
      `INSERT INTO chu_de_chup (ma_chu_de_chup, duong_dan, ma_goi_dich_vu, ten_chu_de, mo_ta, dia_diem, phu_thu, anh_minh_hoa) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        slug,
        serviceId,
        cleanName,
        String(description || "").trim(),
        location || "Bơ Studio & Ngoại cảnh",
        Number(extraPrice) || 0,
        imageUrl,
      ]
    );

    return res.status(201).json({
      success: true,
      message: `Thêm concept "${cleanName}" thành công!`,
      data: { id, slug },
    });
  } catch (error) {
    console.error("Lỗi createConcept:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tạo concept." });
  }
}

export async function updateConcept(req, res) {
  try {
    const { id } = req.params;
    const { serviceId, name, description, extraPrice, imageUrl, location } = req.body;

    const [oldRows] = await pool.query(`SELECT anh_minh_hoa, dia_diem FROM chu_de_chup WHERE ma_chu_de_chup = ? LIMIT 1`, [
      id,
    ]);
    if (oldRows.length === 0) {
      return res.status(404).json({ success: false, error: "Concept không tồn tại." });
    }

    const cleanName = String(name || "").trim();
    const slug = await generateUniqueSlug(pool, "chu_de_chup", cleanName, id);
    await pool.query(
      `UPDATE chu_de_chup SET duong_dan = ?, ma_goi_dich_vu = ?, ten_chu_de = ?, mo_ta = ?, dia_diem = ?, phu_thu = ?, anh_minh_hoa = ? WHERE ma_chu_de_chup = ?`,
      [
        slug,
        serviceId,
        cleanName,
        String(description || "").trim(),
        location || oldRows[0].dia_diem || "Bơ Studio & Ngoại cảnh",
        Number(extraPrice) || 0,
        imageUrl,
        id,
      ]
    );

    if (oldRows[0].anh_minh_hoa && imageUrl && oldRows[0].anh_minh_hoa !== imageUrl) {
      await deleteUploadedFile(oldRows[0].anh_minh_hoa);
    }

    return res.json({
      success: true,
      message: `Cập nhật concept "${cleanName}" thành công!`,
    });
  } catch (error) {
    console.error("Lỗi updateConcept:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi cập nhật concept." });
  }
}

export async function deleteConcept(req, res) {
  try {
    const { id } = req.params;
    const [countRows] = await pool.query(`SELECT COUNT(*) AS cnt FROM don_dat_lich WHERE ma_chu_de_chup = ?`, [id]);
    const bookingsCount = Number(countRows[0]?.cnt || 0);

    if (bookingsCount > 0) {
      return res.status(400).json({
        success: false,
        error: `Không thể xóa: Concept này đang được chọn trong ${bookingsCount} đơn đặt lịch.`,
      });
    }

    const [existing] = await pool.query(`SELECT anh_minh_hoa FROM chu_de_chup WHERE ma_chu_de_chup = ? LIMIT 1`, [id]);
    await pool.query(`DELETE FROM chu_de_chup WHERE ma_chu_de_chup = ?`, [id]);

    if (existing[0]?.anh_minh_hoa) {
      await deleteUploadedFile(existing[0].anh_minh_hoa);
    }

    return res.json({ success: true, message: "Đã xóa concept thành công." });
  } catch (error) {
    console.error("Lỗi deleteConcept:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi xóa concept." });
  }
}
