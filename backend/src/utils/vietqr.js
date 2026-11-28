/**
 * @file backend/src/utils/vietqr.js
 * @description Tiện ích khởi tạo mã thanh toán VietQR động chuẩn NAPAS.
 */

export const DEFAULT_BANK_CONFIG = {
  bankId: process.env.VIETQR_BANK_ID || "MB",
  bankName: process.env.VIETQR_BANK_NAME || "MBBank (Quân Đội)",
  accountNo: process.env.VIETQR_ACCOUNT_NO || "0987654321",
  accountName: process.env.VIETQR_ACCOUNT_NAME || "BO STUDIO",
  template: "compact2",
};

export function generateTransferDescription(bookingId) {
  const shortCode = String(bookingId).replace(/-/g, "").slice(0, 8).toUpperCase();
  return `BO STUDIO ${shortCode}`;
}

export function generateVietQRUrl(amount, description, config = {}) {
  const cfg = { ...DEFAULT_BANK_CONFIG, ...config };
  const encodedDesc = encodeURIComponent(String(description).trim());
  const encodedAccountName = encodeURIComponent(cfg.accountName.trim());

  return `https://img.vietqr.io/image/${cfg.bankId}-${cfg.accountNo}-${cfg.template}.png?amount=${Math.round(
    Number(amount) || 0
  )}&addInfo=${encodedDesc}&accountName=${encodedAccountName}`;
}
