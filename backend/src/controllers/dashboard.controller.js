/**
 * @file backend/src/controllers/dashboard.controller.js
 * @description RESTful API tổng hợp KPI & 3 biểu đồ cho Admin Dashboard (bảng don_dat_lich, goi_dich_vu, nhiep_anh_gia, nguoi_dung).
 */

import { pool } from "../config/db.js";
import { autoCancelExpiredBookings } from "../utils/scheduling.js";

const PAID_STATUSES_SQL = "('DA_COC', 'DANG_CHUP', 'CHO_DUYET_ANH', 'DANG_RETOUCH', 'HOAN_THANH')";

/**
 * Biểu thức SQL tính doanh thu thực nhận chuẩn kế toán (tách bạch trạng thái lịch & dòng tiền):
 * - Đơn hoạt động (đã cọc trở lên): lấy so_tien_da_tra (fallback tong_tien / tien_coc)
 * - Đơn đã hủy nhưng MAT_COC: giữ lại 100% tiền đã thu (bù chi phí cơ hội)
 * - Đơn đã hủy có hoàn một phần (ví dụ hoàn 50% khi hủy 24h-72h): giữ lại (so_tien_da_tra - so_tien_hoan)
 * - Đơn BAO_LUU hoặc CHUA_COC hoặc đang chờ duyệt ngoại lệ: chưa ghi nhận doanh thu
 */
const NET_REVENUE_CASE_SQL = `
  CASE
    WHEN trang_thai IN ${PAID_STATUSES_SQL} THEN
      CASE WHEN so_tien_da_tra > 0 THEN so_tien_da_tra WHEN da_thanh_toan_du = 1 THEN tong_tien ELSE tien_coc END
    WHEN trang_thai = 'DA_HUY' AND trang_thai_coc IN ('MAT_COC', 'HET_HAN_BAO_LUU') THEN
      CASE WHEN so_tien_da_tra > 0 THEN so_tien_da_tra ELSE tien_coc END
    WHEN trang_thai = 'DA_HUY' AND trang_thai_coc IN ('CHO_HOAN_TIEN', 'DA_HOAN_TIEN') THEN
      GREATEST(0, (CASE WHEN so_tien_da_tra > 0 THEN so_tien_da_tra ELSE tien_coc END) - COALESCE(so_tien_hoan, 0))
    ELSE 0
  END
`;

const NET_REVENUE_CASE_B_SQL = `
  CASE
    WHEN b.trang_thai IN ${PAID_STATUSES_SQL} THEN
      CASE WHEN b.so_tien_da_tra > 0 THEN b.so_tien_da_tra WHEN b.da_thanh_toan_du = 1 THEN b.tong_tien ELSE b.tien_coc END
    WHEN b.trang_thai = 'DA_HUY' AND b.trang_thai_coc IN ('MAT_COC', 'HET_HAN_BAO_LUU') THEN
      CASE WHEN b.so_tien_da_tra > 0 THEN b.so_tien_da_tra ELSE b.tien_coc END
    WHEN b.trang_thai = 'DA_HUY' AND b.trang_thai_coc IN ('CHO_HOAN_TIEN', 'DA_HOAN_TIEN') THEN
      GREATEST(0, (CASE WHEN b.so_tien_da_tra > 0 THEN b.so_tien_da_tra ELSE b.tien_coc END) - COALESCE(b.so_tien_hoan, 0))
    ELSE 0
  END
`;

export async function getDashboardStats(req, res) {
  try {
    await autoCancelExpiredBookings();

    // Tính ngày hôm nay chuẩn múi giờ Việt Nam (UTC+7)
    const nowVN = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const todayStr = nowVN.toISOString().slice(0, 10);
    const now = new Date();

    const [
      [depositRows],
      [financialRows],
      [pendingRows],
      [upcomingRows],
      [awaitingProofRows],
      [todayBookings],
      [latestBookings],
      [historyBookings],
      [serviceStatsRows],
      [photographerStatsRows],
    ] = await Promise.all([
      pool.query(
        `SELECT COALESCE(SUM(${NET_REVENUE_CASE_SQL}), 0) AS total_received
         FROM don_dat_lich`
      ),
      pool.query(
        `SELECT
           COALESCE(SUM(CASE WHEN trang_thai_coc = 'CHO_HOAN_TIEN' THEN so_tien_hoan ELSE 0 END), 0) AS pending_refund_amount,
           SUM(CASE WHEN trang_thai_coc = 'CHO_HOAN_TIEN' THEN 1 ELSE 0 END) AS pending_refund_count,
           COALESCE(SUM(CASE WHEN trang_thai_coc = 'BAO_LUU' THEN (CASE WHEN so_tien_da_tra > 0 THEN so_tien_da_tra ELSE tien_coc END) ELSE 0 END), 0) AS credit_hold_amount,
           SUM(CASE WHEN trang_thai_coc = 'BAO_LUU' THEN 1 ELSE 0 END) AS credit_hold_count,
           COALESCE(SUM(CASE WHEN trang_thai = 'DA_HUY' AND trang_thai_coc IN ('MAT_COC', 'HET_HAN_BAO_LUU') THEN (CASE WHEN so_tien_da_tra > 0 THEN so_tien_da_tra ELSE tien_coc END) ELSE 0 END), 0) AS forfeited_deposit_amount,
           SUM(CASE WHEN trang_thai_duyet_huy = 'CHO_DUYET_NGOAI_LE' THEN 1 ELSE 0 END) AS pending_exception_count
         FROM don_dat_lich`
      ),
      pool.query(`SELECT COUNT(*) AS cnt FROM don_dat_lich WHERE trang_thai = 'CHO_XAC_NHAN'`),
      pool.query(
        `SELECT COUNT(*) AS cnt FROM don_dat_lich WHERE trang_thai IN ('DA_COC', 'DANG_CHUP') AND ngay_chup >= ?`,
        [todayStr]
      ),
      pool.query(`SELECT COUNT(*) AS cnt FROM don_dat_lich WHERE trang_thai = 'CHO_DUYET_ANH'`),
      pool.query(
        `SELECT b.ma_don_dat_lich, b.khung_gio, b.trang_thai,
          u.ho_ten AS customer_name, u.so_dien_thoai AS customer_phone,
          s.ten_goi AS service_name,
          p.ho_ten AS photographer_name, p.anh_dai_dien AS photographer_avatar_url
         FROM don_dat_lich b
         INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
         INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
         INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
         WHERE b.ngay_chup = ? AND b.trang_thai <> 'DA_HUY'
         ORDER BY b.khung_gio ASC`,
        [todayStr]
      ),
      pool.query(
        `SELECT b.ma_don_dat_lich, b.ngay_chup, b.khung_gio, b.tien_coc, b.trang_thai,
          u.ho_ten AS customer_name, u.so_dien_thoai AS customer_phone, u.email AS customer_email,
          s.ten_goi AS service_name,
          p.ho_ten AS photographer_name
         FROM don_dat_lich b
         INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
         INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
         INNER JOIN nhiep_anh_gia p ON p.ma_nhiep_anh_gia = b.ma_nhiep_anh_gia
         ORDER BY b.ngay_tao DESC
         LIMIT 5`
      ),
      pool.query(
        `SELECT ngay_tao, (${NET_REVENUE_CASE_SQL}) AS net_revenue, trang_thai
         FROM don_dat_lich
         WHERE ngay_tao >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
           AND (trang_thai IN ${PAID_STATUSES_SQL} OR (trang_thai = 'DA_HUY' AND trang_thai_coc IN ('MAT_COC', 'HET_HAN_BAO_LUU', 'CHO_HOAN_TIEN', 'DA_HOAN_TIEN')))`
      ),
      pool.query(
        `SELECT s.ten_goi AS name,
          SUM(CASE WHEN b.trang_thai IN ${PAID_STATUSES_SQL} THEN 1 ELSE 0 END) AS cnt,
          COALESCE(SUM(${NET_REVENUE_CASE_B_SQL}), 0) AS revenue
         FROM goi_dich_vu s
         LEFT JOIN don_dat_lich b ON b.ma_goi_dich_vu = s.ma_goi_dich_vu
         GROUP BY s.ma_goi_dich_vu, s.ten_goi`
      ),
      pool.query(
        `SELECT p.ho_ten AS name,
          SUM(CASE WHEN b.trang_thai = 'HOAN_THANH' THEN 1 ELSE 0 END) AS completed,
          SUM(CASE WHEN b.ma_don_dat_lich IS NOT NULL AND b.trang_thai <> 'HOAN_THANH' THEN 1 ELSE 0 END) AS in_progress,
          COUNT(b.ma_don_dat_lich) AS total
         FROM nhiep_anh_gia p
         LEFT JOIN don_dat_lich b ON b.ma_nhiep_anh_gia = p.ma_nhiep_anh_gia AND b.trang_thai IN ${PAID_STATUSES_SQL}
         GROUP BY p.ma_nhiep_anh_gia, p.ho_ten`
      ),
    ]);

    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthNum = d.getMonth() + 1;
      const yearNum = d.getFullYear();

      const monthBookings = historyBookings.filter((b) => {
        const bDate = new Date(b.ngay_tao);
        return bDate.getMonth() + 1 === monthNum && bDate.getFullYear() === yearNum;
      });

      const revenue = monthBookings.reduce((sum, b) => sum + Number(b.net_revenue || 0), 0);
      const activeBookingsCount = monthBookings.filter((b) => b.trang_thai !== "DA_HUY").length;

      monthlyData.push({
        month: `Tháng ${monthNum}`,
        revenue,
        bookings: activeBookingsCount,
      });
    }

    const fin = financialRows[0] || {};
    return res.json({
      success: true,
      data: {
        kpis: {
          totalDepositReceived: Number(depositRows[0]?.total_received || 0),
          pendingBookingsCount: Number(pendingRows[0]?.cnt || 0),
          upcomingWeeklyCount: Number(upcomingRows[0]?.cnt || 0),
          awaitingProofCount: Number(awaitingProofRows[0]?.cnt || 0),
        },
        financialSummary: {
          pendingRefundAmount: Number(fin.pending_refund_amount || 0),
          pendingRefundCount: Number(fin.pending_refund_count || 0),
          creditHoldAmount: Number(fin.credit_hold_amount || 0),
          creditHoldCount: Number(fin.credit_hold_count || 0),
          forfeitedDepositAmount: Number(fin.forfeited_deposit_amount || 0),
          pendingExceptionCount: Number(fin.pending_exception_count || 0),
        },
        monthlyData,
        serviceData: serviceStatsRows.map((s) => ({
          name: s.name,
          count: Number(s.cnt || 0),
          revenue: Number(s.revenue || 0),
        })),
        photographerData: photographerStatsRows.map((p) => ({
          name: p.name,
          completed: Number(p.completed || 0),
          inProgress: Number(p.in_progress || 0),
          total: Number(p.total || 0),
        })),
        todayBookings: todayBookings.map((b) => ({
          id: b.ma_don_dat_lich,
          timeSlot: b.khung_gio,
          status: b.trang_thai,
          customerName: b.customer_name,
          customerPhone: b.customer_phone,
          serviceName: b.service_name,
          photographerName: b.photographer_name,
          photographerAvatarUrl: b.photographer_avatar_url,
        })),
        latestBookings: latestBookings.map((b) => ({
          id: b.ma_don_dat_lich,
          bookingDate: b.ngay_chup,
          timeSlot: b.khung_gio,
          depositAmount: Number(b.tien_coc),
          status: b.trang_thai,
          customerName: b.customer_name,
          customerPhone: b.customer_phone,
          customerEmail: b.customer_email,
          serviceName: b.service_name,
          photographerName: b.photographer_name,
        })),
      },
    });
  } catch (error) {
    console.error("Lỗi getDashboardStats:", error);
    return res.status(500).json({ success: false, error: "Lỗi khi tải dữ liệu Dashboard." });
  }
}
