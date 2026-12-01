/**
 * @file frontend/src/utils/authRedirect.js
 * @description Chuẩn hóa đường dẫn điều hướng sau đăng nhập / đăng ký theo phân quyền
 * và chặn Open Redirect (chỉ chấp nhận đường dẫn nội bộ bắt đầu bằng "/").
 */

export function getSafeInternalRedirect(rawRedirect) {
  if (!rawRedirect || typeof rawRedirect !== "string") return "";
  const trimmed = rawRedirect.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "";
  }
  // Không chuyển ngược lại vào chính trang đăng nhập / đăng ký / quên mật khẩu gây vòng lặp
  if (
    trimmed.startsWith("/dang-nhap") ||
    trimmed.startsWith("/dang-ky") ||
    trimmed.startsWith("/quen-mat-khau")
  ) {
    return "";
  }
  return trimmed;
}

export function getPostAuthDestination(user, rawRedirect = "") {
  const role = user?.role;
  const safeRedirect = getSafeInternalRedirect(rawRedirect);

  if (role === "ADMIN") {
    return safeRedirect.startsWith("/admin") ? safeRedirect : "/admin";
  }
  if (role === "PHOTOGRAPHER") {
    return safeRedirect.startsWith("/photographer") ? safeRedirect : "/photographer";
  }
  // CUSTOMER: nếu có redirect hợp lệ (không phải cổng admin/photographer) thì quay về đúng nơi đang thao tác
  if (safeRedirect && !safeRedirect.startsWith("/admin") && !safeRedirect.startsWith("/photographer")) {
    return safeRedirect;
  }
  return "/tai-khoan?tab=bookings";
}
