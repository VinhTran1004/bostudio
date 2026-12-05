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

/**
 * Tạo URL tới trang đăng nhập/đăng ký kèm tham số ?redirect= trỏ về trang hiện tại
 * để sau khi xác thực xong khách hàng quay lại đúng nơi trước đó.
 */
export function buildAuthUrl(authPath, location) {
  if (!location) return authPath;

  const currentPath = `${location.pathname || ""}${location.search || ""}${location.hash || ""}`;
  const safeCurrent = getSafeInternalRedirect(currentPath);
  if (safeCurrent) {
    return `${authPath}?redirect=${encodeURIComponent(safeCurrent)}`;
  }

  // Nếu đang ở sẵn trang đăng nhập/đăng ký có ?redirect= thì giữ nguyên tham số redirect cũ
  const existingRedirect = getSafeInternalRedirect(
    new URLSearchParams(location.search || "").get("redirect")
  );
  if (existingRedirect) {
    return `${authPath}?redirect=${encodeURIComponent(existingRedirect)}`;
  }

  return authPath;
}
