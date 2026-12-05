/**
 * @file backend/src/utils/vnpay.js
 * @description Tiện ích tạo URL thanh toán & xác thực chữ ký HMAC-SHA512 chuẩn VNPay v2.1.0.
 */

import crypto from "crypto";

const DEFAULT_VNP_URL = "https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html";
const DEFAULT_VNP_API_URL = "https://sandbox.vnpayment.vn/merchant_webapi/api/transaction";

export function getVnpayConfig() {
  const tmnCode = String(process.env.VNP_TMN_CODE || "").trim();
  const hashSecret = String(process.env.VNP_HASH_SECRET || "").trim();
  const vnpUrl = String(process.env.VNP_URL || DEFAULT_VNP_URL).trim();
  const apiUrl = String(process.env.VNP_API_URL || DEFAULT_VNP_API_URL).trim();
  const baseFrontend = String(process.env.BASE_URL || "http://localhost:5173").replace(/\/+$/, "");
  const returnUrl = String(process.env.VNP_RETURN_URL || `${baseFrontend}/ket-qua-thanh-toan`).trim();

  if (!tmnCode || !hashSecret) {
    const err = new Error("Hệ thống chưa cấu hình VNP_TMN_CODE hoặc VNP_HASH_SECRET trên máy chủ.");
    err.statusCode = 500;
    throw err;
  }

  return { tmnCode, hashSecret, vnpUrl, apiUrl, returnUrl };
}

/**
 * Định dạng thời gian theo múi giờ Việt Nam (UTC+7): YYYYMMDDHHmmss
 */
export function formatVnpDate(date = new Date()) {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return (
    vnTime.getUTCFullYear() +
    pad(vnTime.getUTCMonth() + 1) +
    pad(vnTime.getUTCDate()) +
    pad(vnTime.getUTCHours()) +
    pad(vnTime.getUTCMinutes()) +
    pad(vnTime.getUTCSeconds())
  );
}

/**
 * Sắp xếp tham số theo bảng chữ cái và mã hóa đúng chuẩn VNPay (khoảng trắng -> '+')
 */
export function sortAndEncodeVnpParams(params) {
  const sorted = {};
  const keys = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && String(params[k]) !== "")
    .sort();

  for (const key of keys) {
    sorted[key] = encodeURIComponent(String(params[key])).replace(/%20/g, "+");
  }
  return sorted;
}

function buildSignData(sortedEncodedParams) {
  return Object.keys(sortedEncodedParams)
    .map((key) => `${key}=${sortedEncodedParams[key]}`)
    .join("&");
}

function signHmacSha512(data, secret) {
  return crypto.createHmac("sha512", secret).update(Buffer.from(data, "utf-8")).digest("hex");
}

/**
 * Tạo mã tham chiếu giao dịch duy nhất: DEP<32hexBookingId><6digitSuffix> hoặc REM<32hexBookingId><6digitSuffix>
 */
export function buildVnpTxnRef(bookingId, paymentType = "DEPOSIT") {
  const prefix = paymentType === "REMAINING" ? "REM" : "DEP";
  const cleanHex = String(bookingId).replace(/-/g, "").toLowerCase();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}${cleanHex}${suffix}`;
}

/**
 * Giải mã paymentType và bookingId UUID chuẩn từ vnp_TxnRef
 */
export function parseVnpTxnRef(txnRef) {
  const raw = String(txnRef || "").trim();
  const match = raw.match(/^(DEP|REM)([0-9a-f]{32})/i);
  if (!match) return null;
  const paymentType = match[1].toUpperCase() === "REM" ? "REMAINING" : "DEPOSIT";
  const h = match[2].toLowerCase();
  const bookingId = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  return { paymentType, bookingId };
}

/**
 * Tạo URL chuyển hướng sang Cổng thanh toán VNPay
 */
export function createVnpayPaymentUrl({
  bookingId,
  amountVnd,
  orderInfo,
  ipAddr = "127.0.0.1",
  paymentType = "DEPOSIT",
  bankCode = "",
}) {
  const { tmnCode, hashSecret, vnpUrl, returnUrl } = getVnpayConfig();

  const now = new Date();
  const expireDate = new Date(now.getTime() + 15 * 60 * 1000);
  const txnRef = buildVnpTxnRef(bookingId, paymentType);

  // Chuẩn hóa IPv6 loopback ::1 -> 127.0.0.1 để VNPay không từ chối IP
  let cleanIp = String(ipAddr || "127.0.0.1").replace(/^::ffff:/, "");
  if (cleanIp === "::1" || !/^\d{1,3}(\.\d{1,3}){3}$/.test(cleanIp)) {
    cleanIp = "127.0.0.1";
  }

  // VNPay khuyến nghị vnp_OrderInfo là chuỗi tiếng Việt không dấu, không chứa ký tự đặc biệt
  const safeOrderInfo = String(orderInfo || `Thanh toan Bo Studio ${bookingId.slice(0, 8).toUpperCase()}`)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);

  const vnpParams = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: tmnCode,
    vnp_Locale: "vn",
    vnp_CurrCode: "VND",
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: safeOrderInfo,
    vnp_OrderType: "other",
    vnp_Amount: Math.round(Number(amountVnd)) * 100,
    vnp_ReturnUrl: returnUrl,
    vnp_IpAddr: cleanIp,
    vnp_CreateDate: formatVnpDate(now),
    vnp_ExpireDate: formatVnpDate(expireDate),
  };

  if (bankCode) {
    vnpParams.vnp_BankCode = String(bankCode).trim();
  }

  const sortedParams = sortAndEncodeVnpParams(vnpParams);
  const signData = buildSignData(sortedParams);
  const secureHash = signHmacSha512(signData, hashSecret);

  return {
    paymentUrl: `${vnpUrl}?${signData}&vnp_SecureHash=${secureHash}`,
    txnRef,
  };
}

/**
 * Xác thực chữ ký vnp_SecureHash trả về từ VNPay bằng timingSafeEqual
 */
export function verifyVnpaySignature(rawQuery) {
  const { hashSecret } = getVnpayConfig();
  const params = { ...(rawQuery || {}) };
  const receivedHash = String(params.vnp_SecureHash || "").trim().toLowerCase();

  delete params.vnp_SecureHash;
  delete params.vnp_SecureHashType;

  if (!receivedHash) return false;

  const sortedParams = sortAndEncodeVnpParams(params);
  const signData = buildSignData(sortedParams);
  const expectedHash = signHmacSha512(signData, hashSecret).toLowerCase();

  const bufA = Buffer.from(receivedHash, "utf-8");
  const bufB = Buffer.from(expectedHash, "utf-8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

const VNPAY_RESPONSE_MESSAGES = {
  "00": "Giao dịch thanh toán thành công.",
  "07": "Trừ tiền thành công nhưng giao dịch bị nghi ngờ (liên quan tới lừa đảo hoặc giao dịch bất thường).",
  "09": "Thẻ/Tài khoản của khách hàng chưa đăng ký dịch vụ InternetBanking tại ngân hàng.",
  "10": "Khách hàng xác thực thông tin thẻ/tài khoản không đúng quá 3 lần.",
  "11": "Đã hết hạn chờ thanh toán. Vui lòng thực hiện lại giao dịch.",
  "12": "Thẻ/Tài khoản của khách hàng bị khóa.",
  "13": "Quý khách nhập sai mật khẩu xác thực giao dịch (OTP).",
  "24": "Khách hàng đã hủy giao dịch thanh toán.",
  "51": "Tài khoản của quý khách không đủ số dư để thực hiện giao dịch.",
  "65": "Tài khoản của quý khách đã vượt quá hạn mức giao dịch trong ngày.",
  "75": "Ngân hàng thanh toán đang bảo trì.",
  "79": "Quý khách nhập sai mật khẩu thanh toán quá số lần quy định.",
  "99": "Giao dịch không thành công. Vui lòng thử lại sau.",
};

export function getVnpayResponseMessage(code) {
  return VNPAY_RESPONSE_MESSAGES[String(code || "99")] || "Giao dịch thanh toán không thành công.";
}

const VNPAY_REFUND_MESSAGES = {
  "00": "Yêu cầu hoàn tiền VNPay thành công.",
  "02": "Mã định danh kết nối (TmnCode) không hợp lệ.",
  "03": "Dữ liệu gửi sang VNPay không đúng định dạng.",
  "91": "Không tìm thấy giao dịch gốc cần hoàn tiền trên hệ thống VNPay.",
  "94": "Yêu cầu hoàn tiền bị trùng lặp trong thời gian giới hạn của API VNPay.",
  "95": "Giao dịch gốc không thành công phía VNPay nên không thể hoàn tiền.",
  "97": "Chữ ký bảo mật (Checksum) gửi sang VNPay không hợp lệ.",
  "99": "Lỗi hệ thống từ cổng thanh toán VNPay. Vui lòng thử lại sau.",
};

export function getVnpayRefundMessage(code, fallback = "") {
  const mapped = VNPAY_REFUND_MESSAGES[String(code || "")];
  if (mapped) return mapped;
  return fallback || "Yêu cầu hoàn tiền qua VNPay không thành công.";
}

function sanitizeVnpAscii(str, maxLen = 200, fallback = "Bo Studio") {
  const clean = String(str || fallback)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9\s._@-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
  return clean || fallback;
}

/**
 * Gửi yêu cầu hoàn tiền (Refund API v2.1.0) sang cổng VNPay Sandbox / Production.
 * Chữ ký HMAC-SHA512 theo đúng thứ tự nối dấu `|` của đặc tả VNPay v2.1.0.
 */
export async function requestVnpayRefund({
  txnRef,
  transactionNo = "0",
  amountVnd,
  originalAmountVnd,
  transactionDate,
  orderInfo,
  createBy = "admin",
  ipAddr = "127.0.0.1",
}) {
  const { tmnCode, hashSecret, apiUrl } = getVnpayConfig();

  const refundVnd = Math.round(Number(amountVnd || 0));
  const origVnd = Math.round(Number(originalAmountVnd || refundVnd));
  if (refundVnd <= 0) {
    const err = new Error("Số tiền hoàn phải lớn hơn 0 VNĐ.");
    err.statusCode = 400;
    throw err;
  }

  let cleanIp = String(ipAddr || "127.0.0.1").replace(/^::ffff:/, "");
  if (cleanIp === "::1" || !/^\d{1,3}(\.\d{1,3}){3}$/.test(cleanIp)) {
    cleanIp = "127.0.0.1";
  }

  const vnp_RequestId = `REF${Date.now()}${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const vnp_Version = "2.1.0";
  const vnp_Command = "refund";
  const vnp_TmnCode = tmnCode;
  // "02": Hoàn toàn phần, "03": Hoàn một phần
  const vnp_TransactionType = refundVnd < origVnd ? "03" : "02";
  const vnp_TxnRef = String(txnRef || "").trim();
  const vnp_Amount = refundVnd * 100;
  const vnp_TransactionNo = String(transactionNo || "0").trim() || "0";
  const vnp_TransactionDate =
    /^\d{14}$/.test(String(transactionDate || ""))
      ? String(transactionDate)
      : formatVnpDate(transactionDate ? new Date(transactionDate) : new Date());
  const vnp_CreateBy = sanitizeVnpAscii(createBy, 50, "admin");
  const vnp_CreateDate = formatVnpDate(new Date());
  const vnp_IpAddr = cleanIp;
  const vnp_OrderInfo = sanitizeVnpAscii(orderInfo, 200, `Hoan tien don ${vnp_TxnRef.slice(0, 12)}`);

  const signData = [
    vnp_RequestId,
    vnp_Version,
    vnp_Command,
    vnp_TmnCode,
    vnp_TransactionType,
    vnp_TxnRef,
    vnp_Amount,
    vnp_TransactionNo,
    vnp_TransactionDate,
    vnp_CreateBy,
    vnp_CreateDate,
    vnp_IpAddr,
    vnp_OrderInfo,
  ].join("|");

  const vnp_SecureHash = signHmacSha512(signData, hashSecret);

  const payload = {
    vnp_RequestId,
    vnp_Version,
    vnp_Command,
    vnp_TmnCode,
    vnp_TransactionType,
    vnp_TxnRef,
    vnp_Amount,
    vnp_OrderInfo,
    vnp_TransactionNo,
    vnp_TransactionDate,
    vnp_CreateBy,
    vnp_CreateDate,
    vnp_IpAddr,
    vnp_SecureHash,
  };

  let response;
  try {
    response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
  } catch (networkErr) {
    const err = new Error(`Không thể kết nối đến cổng VNPay Refund API (${networkErr?.message || "Timeout"}).`);
    err.statusCode = 502;
    throw err;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  const responseCode = String(data?.vnp_ResponseCode || "");
  return {
    ok: response.ok && responseCode === "00",
    httpStatus: response.status,
    requestId: vnp_RequestId,
    transactionType: vnp_TransactionType,
    responseCode: responseCode || String(response.status),
    message: getVnpayRefundMessage(responseCode, data?.vnp_Message),
    vnpTransactionNo: String(data?.vnp_TransactionNo || ""),
    raw: data,
  };
}
