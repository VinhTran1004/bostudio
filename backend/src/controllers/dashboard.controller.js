/**
 * @file backend/src/controllers/dashboard.controller.js
 * @description RESTful API tổng hợp KPI & 3 biểu đồ cho Admin Dashboard.
 * Đã vá Lỗ hổng #11: Quét đơn quá hạn trước khi đếm & chỉ tính doanh thu trên các đơn ĐÃ CỌC trở lên.
 */

import { pool } from "../config/db.js";
import { autoCancelExpiredBookings } from "../utils/scheduling.js";

const PAID_STATUSES_SQL = "('DA_COC', 'DANG_CHUP', 'CHO_DUYET_ANH', 'DANG_RETOUCH', 'HOAN_THANH')";

export async function getDashboardStats(req, res) {
  try {
    await autoCancelExpiredBookings();

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;

    const [
      [depositRows],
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
        `SELECT COALESCE(SUM(CASE WHEN paid_amount > 0 THEN paid_amount WHEN is_fully_paid = 1 THEN total_price ELSE deposit_amount END), 0) AS total_received
         FROM bookings
         WHERE status IN ${PAID_STATUSES_SQL}`
      ),
      pool.query(`SELECT COUNT(*) AS cnt FROM bookings WHERE status = 'CHO_XAC_NHAN'`),
      pool.query(
        `SELECT COUNT(*) AS cnt FROM bookings WHERE status IN ('DA_COC', 'DANG_CHUP') AND booking_date >= ?`,
        [todayStr]
      ),
      pool.query(`SELECT COUNT(*) AS cnt FROM bookings WHERE status = 'CHO_DUYET_ANH'`),
      pool.query(
        `SELECT b.id, b.time_slot, b.status,
          u.full_name AS customer_name, u.phone AS customer_phone,
          s.name AS service_name,
          p.full_name AS photographer_name, p.avatar_url AS photographer_avatar_url
         FROM bookings b
         INNER JOIN users u ON u.id = b.user_id
         INNER JOIN services s ON s.id = b.service_id
         INNER JOIN photographers p ON p.id = b.photographer_id
         WHERE b.booking_date = ? AND b.status <> 'DA_HUY'
         ORDER BY b.time_slot ASC`,
        [todayStr]
      ),
      pool.query(
        `SELECT b.id, b.booking_date, b.time_slot, b.deposit_amount, b.status,
          u.full_name AS customer_name, u.phone AS customer_phone, u.email AS customer_email,
          s.name AS service_name,
          p.full_name AS photographer_name
         FROM bookings b
         INNER JOIN users u ON u.id = b.user_id
         INNER JOIN services s ON s.id = b.service_id
         INNER JOIN photographers p ON p.id = b.photographer_id
         ORDER BY b.created_at DESC
         LIMIT 5`
      ),
      // CHỈ tính doanh thu thực thu từ các đơn ĐÃ PHÁT SINH THU TIỀN (từ DA_COC trở lên) dựa trên paid_amount
      pool.query(
        `SELECT created_at, total_price, deposit_amount, paid_amount, is_fully_paid, status
         FROM bookings
         WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH) AND status IN ${PAID_STATUSES_SQL}`
      ),
      pool.query(
        `SELECT s.name,
          COUNT(b.id) AS cnt,
          COALESCE(SUM(CASE WHEN b.paid_amount > 0 THEN b.paid_amount WHEN b.is_fully_paid = 1 THEN b.total_price ELSE b.deposit_amount END), 0) AS revenue
         FROM services s
         LEFT JOIN bookings b ON b.service_id = s.id AND b.status IN ${PAID_STATUSES_SQL}
         GROUP BY s.id, s.name`
      ),
      pool.query(
        `SELECT p.full_name AS name,
          SUM(CASE WHEN b.status = 'HOAN_THANH' THEN 1 ELSE 0 END) AS completed,
          SUM(CASE WHEN b.id IS NOT NULL AND b.status <> 'HOAN_THANH' THEN 1 ELSE 0 END) AS in_progress,
          COUNT(b.id) AS total
         FROM photographers p
         LEFT JOIN bookings b ON b.photographer_id = p.id AND b.status IN ${PAID_STATUSES_SQL}
         GROUP BY p.id, p.full_name`
      ),
    ]);

    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthNum = d.getMonth() + 1;
      const yearNum = d.getFullYear();

      const monthBookings = historyBookings.filter((b) => {
        const bDate = new Date(b.created_at);
        return bDate.getMonth() + 1 === monthNum && bDate.getFullYear() === yearNum;
      });

      const revenue = monthBookings.reduce((sum, b) => {
        if (Number(b.paid_amount) > 0) return sum + Number(b.paid_amount);
        if (b.is_fully_paid || b.status === "HOAN_THANH") return sum + Number(b.total_price);
        return sum + Number(b.deposit_amount);
      }, 0);

      monthlyData.push({
        month: `Tháng ${monthNum}`,
        revenue,
        bookings: monthBookings.length,
      });
    }

    return res.json({
      success: true,
      data: {
        kpis: {
          totalDepositReceived: Number(depositRows[0]?.total_received || 0),
          pendingBookingsCount: Number(pendingRows[0]?.cnt || 0),
          upcomingWeeklyCount: Number(upcomingRows[0]?.cnt || 0),
          awaitingProofCount: Number(awaitingProofRows[0]?.cnt || 0),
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
          id: b.id,
          timeSlot: b.time_slot,
          status: b.status,
          customerName: b.customer_name,
          customerPhone: b.customer_phone,
          serviceName: b.service_name,
          photographerName: b.photographer_name,
          photographerAvatarUrl: b.photographer_avatar_url,
        })),
        latestBookings: latestBookings.map((b) => ({
          id: b.id,
          bookingDate: b.booking_date,
          timeSlot: b.time_slot,
          depositAmount: Number(b.deposit_amount),
          status: b.status,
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
