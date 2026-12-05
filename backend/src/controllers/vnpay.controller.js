/**
 * @file backend/src/controllers/vnpay.controller.js
 * @description RESTful API tích hợp Cổng thanh toán VNPay v2.1.0 (Tạo URL thanh toán, Xử lý Return URL & IPN).
 */

import { v4 as uuidv4 } from "uuid";
import { pool, withTransaction, withScheduleLock } from "../config/db.js";
import { emitNotification, notifyPhotographerByProfileId, recordAuditLog } from "../utils/realtime.js";
import {
  validateScheduleAvailability,
  isOutdoorLocation,
  isStudioLocation,
} from "../utils/scheduling.js";
import {
  getVnpayConfig,
  createVnpayPaymentUrl,
  verifyVnpaySignature,
  parseVnpTxnRef,
  getVnpayResponseMessage,
} from "../utils/vnpay.js";

/**
 * Ghi bản ghi vào sổ cái `giao_dich_thanh_toan` trong cùng transaction.
 * Nhờ ràng buộc UNIQUE trên `ma_tham_chieu` (vnp_TxnRef) và `(cong_thanh_toan, ma_giao_dich_cong)`,
 * mọi yêu cầu phát lại (Replay Attack) hoặc trùng Return/IPN đều bị chặn nguyên tử (trả về false).
 */
async function claimVnpayTransaction(conn, { bookingId, paymentType, txnRef, transactionNo, paidVnd, bankCode }) {
  const cleanTxnRef = String(txnRef || "").trim();
  const cleanTxnNo = String(transactionNo || "").trim() || null;
  if (!cleanTxnRef) {
    const err = new Error("Thiếu mã tham chiếu giao dịch VNPay (vnp_TxnRef).");
    err.rspCode = "01";
    throw err;
  }

  try {
    await conn.query(
      `INSERT INTO giao_dich_thanh_toan
       (ma_giao_dich, ma_don_dat_lich, cong_thanh_toan, loai_thanh_toan, ma_tham_chieu, ma_giao_dich_cong, so_tien, ma_ngan_hang)
       VALUES (?, ?, 'VNPAY', ?, ?, ?, ?, ?)`,
      [uuidv4(), bookingId, paymentType, cleanTxnRef, cleanTxnNo, paidVnd, bankCode || null]
    );
    return true;
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY" || err?.errno === 1062) {
      return false;
    }
    throw err;
  }
}

/**
 * Hàm dùng chung cập nhật trạng thái đơn hàng sau khi VNPay xác nhận giao dịch thành công (idempotent & chống Replay).
 */
async function applyVerifiedVnpayPayment({ bookingId, paymentType, paidVnd, txnRef, transactionNo, bankCode, actor = null }) {
  const [rows] = await pool.query(
    `SELECT b.*, u.ho_ten AS customer_name, s.ten_goi AS service_name, c.dia_diem AS concept_location
     FROM don_dat_lich b
     INNER JOIN nguoi_dung u ON u.ma_nguoi_dung = b.ma_nguoi_dung
     INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
     LEFT JOIN chu_de_chup c ON c.ma_chu_de_chup = b.ma_chu_de_chup
     WHERE b.ma_don_dat_lich = ? LIMIT 1`,
    [bookingId]
  );
  const booking = rows[0];
  if (!booking) {
    return { rspCode: "01", message: "Không tìm thấy đơn đặt lịch." };
  }

  const totalPrice = Number(booking.tong_tien || 0);
  const depositAmount = Number(booking.tien_coc || 0);

  if (paymentType === "DEPOSIT") {
    const bookingDateStr = String(booking.ngay_chup).slice(0, 10);
    let outcome = null;

    await withScheduleLock(bookingDateStr, async (conn) => {
      const [freshRows] = await conn.query(
        `SELECT trang_thai, han_giu_cho, tong_tien, tien_coc, so_tien_da_tra, ma_don_bao_luu_nguon
         FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`,
        [bookingId]
      );
      const fresh = freshRows[0];
      if (!fresh) {
        outcome = { rspCode: "01", message: "Không tìm thấy đơn đặt lịch." };
        return;
      }

      // Kiểm tra sổ cái chống replay trước tiên
      const claimed = await claimVnpayTransaction(conn, {
        bookingId,
        paymentType: "DEPOSIT",
        txnRef,
        transactionNo,
        paidVnd,
        bankCode,
      });
      if (!claimed) {
        outcome = {
          rspCode: "02",
          alreadyProcessed: true,
          message: "Giao dịch thanh toán cọc VNPay này đã được ghi nhận trước đó.",
          booking: fresh,
        };
        return;
      }

      if (fresh.trang_thai !== "CHO_XAC_NHAN") {
        // Rollback ledger insert bằng cách ném lỗi kiểm soát
        const err = new Error(
          fresh.trang_thai === "DA_HUY"
            ? "Đơn đặt lịch đã bị hủy trước đó."
            : "Đơn đặt lịch đã được xác nhận đặt cọc trước đó."
        );
        err.vnpayOutcome = {
          rspCode: "02",
          alreadyProcessed: fresh.trang_thai !== "DA_HUY",
          message: err.message,
          booking: fresh,
        };
        throw err;
      }

      // Bảo vệ chống tiêu trùng BAO_LUU khi chốt cọc muộn (CRIT-02)
      let effectiveCreditOnHold = Number(fresh.so_tien_da_tra || 0);
      if (fresh.ma_don_bao_luu_nguon) {
        const [srcRows] = await conn.query(
          `SELECT trang_thai_coc, han_bao_luu FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`,
          [fresh.ma_don_bao_luu_nguon]
        );
        const src = srcRows[0];
        if (src && src.trang_thai_coc === "BAO_LUU") {
          // Đơn nguồn vừa được hoàn về BAO_LUU do quá hạn -> khóa lại DA_SU_DUNG_BAO_LUU để tránh tiêu lần 2
          await conn.query(
            `UPDATE don_dat_lich SET trang_thai_coc = 'DA_SU_DUNG_BAO_LUU' WHERE ma_don_dat_lich = ?`,
            [fresh.ma_don_bao_luu_nguon]
          );
        } else if (!src || src.trang_thai_coc !== "DA_SU_DUNG_BAO_LUU") {
          effectiveCreditOnHold = 0;
        }
      }

      const requiredDepositNow = Math.max(0, Number(fresh.tien_coc || 0) - effectiveCreditOnHold);
      if (paidVnd < requiredDepositNow) {
        const err = new Error(
          `Số tiền thanh toán (${paidVnd.toLocaleString("vi-VN")} VNĐ) nhỏ hơn tiền cọc cần đóng (${requiredDepositNow.toLocaleString("vi-VN")} VNĐ).`
        );
        err.vnpayOutcome = { rspCode: "04", message: err.message, booking: fresh };
        throw err;
      }

      const isExpired = fresh.han_giu_cho && new Date(fresh.han_giu_cho).getTime() <= Date.now();
      if (isExpired) {
        await validateScheduleAvailability(conn, {
          photographerId: booking.ma_nhiep_anh_gia,
          bookingDate: bookingDateStr,
          timeSlot: booking.khung_gio,
          isStudioSession: isStudioLocation(booking.concept_location),
          isCurrentOutdoor: isOutdoorLocation(booking.concept_location),
          excludeBookingId: booking.ma_don_dat_lich,
          forUpdate: true,
        });
      }

      const recordedPaid = Math.min(Number(fresh.tong_tien), effectiveCreditOnHold + paidVnd);
      const isNowFullyPaid = recordedPaid >= Number(fresh.tong_tien);

      await conn.query(
        `UPDATE don_dat_lich
         SET trang_thai = 'DA_COC',
             trang_thai_coc = CASE WHEN ? = 1 THEN 'DA_QUYET_TOAN' ELSE 'DA_COC' END,
             phuong_thuc_thanh_toan = 'VNPAY',
             so_tien_da_tra = ?,
             da_thanh_toan_du = ?,
             thoi_diem_quyet_toan = CASE WHEN ? = 1 THEN NOW() ELSE thoi_diem_quyet_toan END
         WHERE ma_don_dat_lich = ?`,
        [isNowFullyPaid ? 1 : 0, recordedPaid, isNowFullyPaid ? 1 : 0, isNowFullyPaid ? 1 : 0, bookingId]
      );
    }).catch((err) => {
      if (err?.vnpayOutcome) {
        outcome = err.vnpayOutcome;
        return;
      }
      throw err;
    });

    if (outcome) return outcome;

    const shortCode = bookingId.slice(0, 8).toUpperCase();
    emitNotification({
      recipientRole: "ADMIN",
      type: "DEPOSIT_PAID",
      title: "Đã nhận tiền cọc qua VNPay",
      message: `Đơn #${shortCode} (${booking.customer_name}) vừa thanh toán ${paidVnd.toLocaleString("vi-VN")} VNĐ qua VNPay (${bankCode || "VNPay"} · GD #${transactionNo || "N/A"}).`,
      link: "/admin/bookings",
    });
    emitNotification({
      recipientRole: "CUSTOMER",
      recipientUserId: booking.ma_nguoi_dung,
      type: "DEPOSIT_PAID",
      title: "Thanh toán cọc VNPay thành công",
      message: `Hệ thống đã nhận ${paidVnd.toLocaleString("vi-VN")} VNĐ qua VNPay cho đơn #${shortCode}. Lịch chụp đã được chốt chính thức!`,
      link: "/tai-khoan?tab=bookings",
    });
    notifyPhotographerByProfileId(booking.ma_nhiep_anh_gia, {
      type: "BOOKING_CONFIRMED",
      title: "Ca chụp đã được chốt cọc VNPay",
      message: `Đơn #${shortCode} (${booking.customer_name}) ngày ${bookingDateStr} (${booking.khung_gio}) đã đặt cọc thành công qua VNPay.`,
      link: "/photographer",
    });
    recordAuditLog({
      actor: actor || { fullName: "Cổng thanh toán VNPay", role: "SYSTEM" },
      action: "VNPAY_DEPOSIT_SUCCESS",
      entityType: "BOOKING",
      entityId: bookingId,
      summary: `VNPay xác nhận nhận cọc ${paidVnd.toLocaleString("vi-VN")} VNĐ cho đơn #${shortCode} (Mã GD: ${transactionNo || "N/A"}, Ngân hàng: ${bankCode || "N/A"}).`,
    });

    return {
      rspCode: "00",
      message: `Thanh toán cọc ${paidVnd.toLocaleString("vi-VN")} VNĐ thành công qua VNPay!`,
      booking: { ...booking, trang_thai: "DA_COC" },
    };
  }

  // paymentType === "REMAINING" (Quyết toán phần còn lại 70% + phụ phí nếu có — bọc transaction + FOR UPDATE + chống Replay)
  let remainingOutcome = null;
  let updatedTotalPrice = totalPrice;
  let updatedIsFullyPaid = false;

  await withTransaction(async (conn) => {
    const [freshRows] = await conn.query(
      `SELECT trang_thai, tong_tien, tien_coc, so_tien_da_tra, da_thanh_toan_du
       FROM don_dat_lich WHERE ma_don_dat_lich = ? LIMIT 1 FOR UPDATE`,
      [bookingId]
    );
    const fresh = freshRows[0];
    if (!fresh) {
      remainingOutcome = { rspCode: "01", message: "Không tìm thấy đơn đặt lịch." };
      return;
    }

    // Chặn Replay Attack: nếu mã giao dịch VNPay này đã từng xử lý thì dừng ngay lập tức
    const claimed = await claimVnpayTransaction(conn, {
      bookingId,
      paymentType: "REMAINING",
      txnRef,
      transactionNo,
      paidVnd,
      bankCode,
    });
    if (!claimed) {
      remainingOutcome = {
        rspCode: "02",
        alreadyProcessed: true,
        message: "Giao dịch VNPay này đã được ghi nhận trước đó và không thể phát lại.",
        booking: fresh,
      };
      return;
    }

    if (["CHO_XAC_NHAN", "DA_HUY"].includes(fresh.trang_thai)) {
      const err = new Error("Đơn đặt lịch chưa đặt cọc hoặc đã hủy.");
      err.vnpayOutcome = { rspCode: "02", message: err.message, booking: fresh };
      throw err;
    }

    const freshTotal = Number(fresh.tong_tien || 0);
    const freshPaid = Number(fresh.so_tien_da_tra || 0);
    const freshRemaining = Math.max(0, freshTotal - freshPaid);

    if (fresh.da_thanh_toan_du && freshRemaining === 0) {
      const err = new Error("Đơn đặt lịch này đã được thanh toán đủ 100% trước đó.");
      err.vnpayOutcome = { rspCode: "02", alreadyProcessed: true, message: err.message, booking: fresh };
      throw err;
    }

    if (paidVnd < freshRemaining) {
      const err = new Error(
        `Số tiền thanh toán (${paidVnd.toLocaleString("vi-VN")} VNĐ) chưa đủ phần còn lại (${freshRemaining.toLocaleString("vi-VN")} VNĐ).`
      );
      err.vnpayOutcome = { rspCode: "04", message: err.message, booking: fresh };
      throw err;
    }

    const nextPaid = Math.min(freshTotal, freshPaid + paidVnd);
    const isNowFullyPaid = nextPaid >= freshTotal;
    updatedTotalPrice = freshTotal;
    updatedIsFullyPaid = isNowFullyPaid;

    await conn.query(
      `UPDATE don_dat_lich
       SET so_tien_da_tra = ?,
           da_thanh_toan_du = ?,
           trang_thai_coc = CASE WHEN ? = 1 THEN 'DA_QUYET_TOAN' ELSE 'DA_COC' END,
           thoi_diem_quyet_toan = CASE WHEN ? = 1 THEN NOW() ELSE thoi_diem_quyet_toan END,
           phuong_thuc_thanh_toan = 'VNPAY'
       WHERE ma_don_dat_lich = ?`,
      [nextPaid, isNowFullyPaid ? 1 : 0, isNowFullyPaid ? 1 : 0, isNowFullyPaid ? 1 : 0, bookingId]
    );
  }).catch((err) => {
    if (err?.vnpayOutcome) {
      remainingOutcome = err.vnpayOutcome;
      return;
    }
    throw err;
  });

  if (remainingOutcome) return remainingOutcome;

  const shortCode = bookingId.slice(0, 8).toUpperCase();
  emitNotification({
    recipientRole: "ADMIN",
    type: "FULL_PAYMENT_CONFIRMED",
    title: "Khách đã quyết toán đủ 100% qua VNPay",
    message: `Đơn #${shortCode} (${booking.customer_name}) vừa thanh toán phần còn lại ${paidVnd.toLocaleString("vi-VN")} VNĐ qua VNPay.`,
    link: "/admin/bookings",
  });
  emitNotification({
    recipientRole: "CUSTOMER",
    recipientUserId: booking.ma_nguoi_dung,
    type: "FULL_PAYMENT_CONFIRMED",
    title: "Quyết toán 100% thành công qua VNPay",
    message: `Bạn đã thanh toán đủ 100% chi phí cho đơn #${shortCode} qua VNPay. Cảm ơn bạn!`,
    link: "/tai-khoan?tab=bookings",
  });
  recordAuditLog({
    actor: actor || { fullName: "Cổng thanh toán VNPay", role: "SYSTEM" },
    action: "VNPAY_REMAINING_SUCCESS",
    entityType: "BOOKING",
    entityId: bookingId,
    summary: `VNPay xác nhận quyết toán phần còn lại ${paidVnd.toLocaleString("vi-VN")} VNĐ cho đơn #${shortCode} (Mã GD: ${transactionNo || "N/A"}).`,
  });

  return {
    rspCode: "00",
    message: `Đã quyết toán đủ 100% (${updatedTotalPrice.toLocaleString("vi-VN")} VNĐ) thành công qua VNPay!`,
    booking: { ...booking, da_thanh_toan_du: updatedIsFullyPaid ? 1 : 0 },
  };
}

/**
 * POST /api/payments/vnpay/create-url
 * Yêu cầu đăng nhập: Khởi tạo đường dẫn thanh toán VNPay cho đơn đặt lịch (DEPOSIT 30% hoặc REMAINING 70%).
 */
export async function createVnpayUrl(req, res) {
  try {
    const { bookingId, paymentType = "DEPOSIT", bankCode = "" } = req.body || {};
    if (!bookingId) {
      return res.status(400).json({ success: false, error: "Thiếu mã đơn đặt lịch." });
    }

    const [rows] = await pool.query(
      `SELECT b.*, s.ten_goi AS service_name
       FROM don_dat_lich b
       INNER JOIN goi_dich_vu s ON s.ma_goi_dich_vu = b.ma_goi_dich_vu
       WHERE b.ma_don_dat_lich = ? LIMIT 1`,
      [bookingId]
    );
    const booking = rows[0];
    if (!booking) {
      return res.status(404).json({ success: false, error: "Không tìm thấy đơn đặt lịch." });
    }

    if (booking.ma_nguoi_dung !== req.user.userId && req.user.role !== "ADMIN") {
      return res.status(403).json({ success: false, error: "Bạn không có quyền thanh toán cho đơn đặt lịch này." });
    }

    const normalizedType = paymentType === "REMAINING" ? "REMAINING" : "DEPOSIT";
    const totalPrice = Number(booking.tong_tien || 0);
    const depositAmount = Number(booking.tien_coc || 0);
    const paidAmount = Number(booking.so_tien_da_tra || 0);
    const remainingAmount = Math.max(0, totalPrice - paidAmount);

    let amountToPay = 0;
    let orderInfo = "";
    const shortCode = booking.ma_don_dat_lich.slice(0, 8).toUpperCase();

    if (normalizedType === "DEPOSIT") {
      if (booking.trang_thai !== "CHO_XAC_NHAN") {
        return res.status(400).json({
          success: false,
          error: `Đơn đặt lịch #${shortCode} hiện ở trạng thái "${booking.trang_thai}", không cần thanh toán cọc nữa.`,
        });
      }
      amountToPay = Math.max(0, depositAmount - paidAmount);
      orderInfo =
        paidAmount > 0
          ? `Thanh toan coc bu don ${shortCode} - ${booking.service_name}`
          : `Dat coc 30 phan tram don ${shortCode} - ${booking.service_name}`;
    } else {
      if (["CHO_XAC_NHAN", "DA_HUY"].includes(booking.trang_thai)) {
        return res.status(400).json({
          success: false,
          error: "Vui lòng thanh toán cọc trước khi quyết toán phần còn lại.",
        });
      }
      if (booking.da_thanh_toan_du && remainingAmount === 0) {
        return res.status(400).json({
          success: false,
          error: "Đơn đặt lịch này đã được thanh toán đủ 100%.",
        });
      }
      amountToPay = remainingAmount;
      orderInfo = `Quyet toan don chup ${shortCode} - ${booking.service_name}`;
    }

    if (amountToPay <= 0) {
      return res.status(400).json({ success: false, error: "Số tiền thanh toán không hợp lệ." });
    }

    const clientIp = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const { paymentUrl, txnRef } = createVnpayPaymentUrl({
      bookingId: booking.ma_don_dat_lich,
      amountVnd: amountToPay,
      orderInfo,
      ipAddr: clientIp,
      paymentType: normalizedType,
      bankCode,
    });

    return res.json({
      success: true,
      paymentUrl,
      txnRef,
      bookingId: booking.ma_don_dat_lich,
      paymentType: normalizedType,
      amount: amountToPay,
    });
  } catch (error) {
    console.error("Lỗi createVnpayUrl:", error);
    return res.status(error?.statusCode || 500).json({
      success: false,
      error: error?.message || "Không thể khởi tạo phiên thanh toán VNPay.",
    });
  }
}

/**
 * GET /api/payments/vnpay/return
 * Frontend trang `/ket-qua-thanh-toan` gọi API này với nguyên vẹn query string VNPay trả về để xác thực chữ ký & chốt đơn.
 */
export async function handleVnpayReturn(req, res) {
  try {
    const query = req.query || {};
    const isValidSig = verifyVnpaySignature(query);
    if (!isValidSig) {
      return res.status(400).json({
        success: false,
        verified: false,
        code: "97",
        message: "Chữ ký xác thực VNPay không hợp lệ. Giao dịch bị từ chối.",
      });
    }

    const { tmnCode } = getVnpayConfig();
    if (String(query.vnp_TmnCode || "").trim() !== tmnCode) {
      return res.status(400).json({
        success: false,
        verified: false,
        code: "97",
        message: "Mã định danh cửa hàng VNPay (vnp_TmnCode) không khớp.",
      });
    }

    const parsedRef = parseVnpTxnRef(query.vnp_TxnRef);
    const responseCode = String(query.vnp_ResponseCode || "99");
    const transactionStatus = String(query.vnp_TransactionStatus || "99");
    const paidVnd = Math.round(Number(query.vnp_Amount || 0) / 100);
    const transactionNo = String(query.vnp_TransactionNo || "");
    const bankCode = String(query.vnp_BankCode || "");
    const payDate = String(query.vnp_PayDate || "");

    if (!parsedRef) {
      return res.status(400).json({
        success: false,
        verified: true,
        code: "01",
        message: "Mã tham chiếu đơn hàng từ VNPay không hợp lệ.",
      });
    }

    if (responseCode !== "00" || transactionStatus !== "00") {
      return res.json({
        success: false,
        verified: true,
        code: responseCode,
        message: getVnpayResponseMessage(responseCode),
        bookingId: parsedRef.bookingId,
        paymentType: parsedRef.paymentType,
        amount: paidVnd,
        transactionNo,
        bankCode,
        payDate,
      });
    }

    const result = await applyVerifiedVnpayPayment({
      bookingId: parsedRef.bookingId,
      paymentType: parsedRef.paymentType,
      paidVnd,
      txnRef: String(query.vnp_TxnRef || ""),
      transactionNo,
      bankCode,
    });

    const isSuccess = result.rspCode === "00" || Boolean(result.alreadyProcessed);
    return res.json({
      success: isSuccess,
      verified: true,
      alreadyProcessed: Boolean(result.alreadyProcessed),
      code: result.rspCode,
      message: result.message,
      bookingId: parsedRef.bookingId,
      paymentType: parsedRef.paymentType,
      amount: paidVnd,
      transactionNo,
      bankCode,
      payDate,
      bookingStatus: result.booking?.trang_thai || null,
    });
  } catch (error) {
    console.error("Lỗi handleVnpayReturn:", error);
    return res.status(500).json({
      success: false,
      verified: false,
      code: "99",
      message: "Lỗi máy chủ khi đối soát kết quả thanh toán VNPay.",
    });
  }
}

/**
 * GET /api/payments/vnpay/ipn
 * Endpoint Server-to-Server IPN chuẩn VNPay (khi chạy trên domain public có HTTPS).
 */
export async function handleVnpayIpn(req, res) {
  try {
    const query = req.query || {};
    if (!verifyVnpaySignature(query)) {
      return res.status(200).json({ RspCode: "97", Message: "Checksum failed" });
    }
    const { tmnCode } = getVnpayConfig();
    if (String(query.vnp_TmnCode || "").trim() !== tmnCode) {
      return res.status(200).json({ RspCode: "97", Message: "Invalid TmnCode" });
    }

    const parsedRef = parseVnpTxnRef(query.vnp_TxnRef);
    if (!parsedRef) {
      return res.status(200).json({ RspCode: "01", Message: "Order not found" });
    }

    const responseCode = String(query.vnp_ResponseCode || "99");
    const transactionStatus = String(query.vnp_TransactionStatus || "99");
    const paidVnd = Math.round(Number(query.vnp_Amount || 0) / 100);

    if (responseCode !== "00" || transactionStatus !== "00") {
      return res.status(200).json({ RspCode: "00", Message: "Confirm Success" });
    }

    const result = await applyVerifiedVnpayPayment({
      bookingId: parsedRef.bookingId,
      paymentType: parsedRef.paymentType,
      paidVnd,
      txnRef: String(query.vnp_TxnRef || ""),
      transactionNo: String(query.vnp_TransactionNo || ""),
      bankCode: String(query.vnp_BankCode || ""),
    });

    const msgMap = {
      "00": "Confirm Success",
      "01": "Order not found",
      "02": "Order already confirmed",
      "04": "Invalid amount",
    };
    return res.status(200).json({
      RspCode: result.rspCode || "99",
      Message: msgMap[result.rspCode] || "Unknown error",
    });
  } catch (error) {
    console.error("Lỗi handleVnpayIpn:", error);
    return res.status(200).json({ RspCode: "99", Message: "Unknown error" });
  }
}
