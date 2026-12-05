import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Camera,
  Settings,
  User,
  Calendar,
  Image as ImageIcon,
  LogOut,
  ChevronDown,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import NotificationBell from "../common/NotificationBell";
import { buildAuthUrl } from "../../utils/authRedirect";

const NAV_LINKS = [
  { href: "/", label: "Trang chủ" },
  { href: "/dich-vu", label: "Dịch vụ" },
  { href: "/gallery", label: "Thư viện Concept" },
  { href: "/nhiep-anh-gia", label: "Đội ngũ" },
];

const PROTECTED_LOGOUT_PREFIXES = [
  "/tai-khoan",
  "/admin",
  "/photographer",
  "/ket-qua-thanh-toan",
];

function isProtectedLogoutPath(pathname) {
  return PROTECTED_LOGOUT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const { pathname } = location;
  const loginUrl = buildAuthUrl("/dang-nhap", location);
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 16);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsDropdownOpen(false);
        setIsMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setIsMobileOpen(false);
    setIsDropdownOpen(false);
  }, [pathname]);

  const isActive = (href) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href.split("?")[0]);
  };

  const handleLogout = () => {
    const shouldRedirectHome = isProtectedLogoutPath(pathname);
    setIsDropdownOpen(false);
    setIsMobileOpen(false);
    if (shouldRedirectHome) {
      navigate("/", { replace: true });
    }
    logout();
  };

  if (pathname.startsWith("/admin") || pathname.startsWith("/photographer")) return null;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-studio-bg/95 backdrop-blur-md shadow-[0_4px_20px_-6px_rgba(28,36,27,0.1)] border-b border-studio-border"
          : "bg-studio-bg/85 backdrop-blur-md border-b border-studio-border/60"
      }`}
    >
      <nav aria-label="Điều hướng chính" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[72px] md:h-[84px] gap-4">
          {/* Logo thương hiệu */}
          <Link to="/" className="flex items-center gap-3 group min-h-[44px] py-1">
            <span className="w-10 h-10 rounded-xl bg-studio-dark text-studio-cream flex items-center justify-center transition-transform duration-200 group-hover:scale-105 shadow-xs">
              <Camera className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col leading-none">
              <span
                className="text-xl font-bold tracking-tight text-studio-dark"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                Bơ Studio
              </span>
              <span className="text-[10px] text-studio-muted tracking-[0.22em] uppercase font-semibold mt-1">
                Photography
              </span>
            </div>
          </Link>

          {/* Menu điều hướng giữa (Desktop) */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-full bg-studio-cream-soft/80 border border-studio-border/80">
            {NAV_LINKS.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`min-h-[40px] px-4 py-2 rounded-full text-sm font-medium inline-flex items-center transition-all duration-200 ${
                    active
                      ? "bg-studio-dark text-white shadow-xs font-semibold"
                      : "text-studio-muted hover:bg-studio-surface/90 hover:text-studio-dark"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          {/* Khu vực hành động & tài khoản (Desktop) */}
          <div className="hidden md:flex items-center gap-3">
            {(!user || user.role === "CUSTOMER") && (
              <Link
                to="/dat-lich"
                className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-full text-sm font-semibold bg-studio-accent-dark text-white hover:bg-studio-dark active:scale-[0.98] transition-all duration-200 shadow-xs hover:shadow-md"
              >
                Đặt lịch ngay
              </Link>
            )}

            {user ? (
              <div className="flex items-center gap-2.5">
                <NotificationBell />
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen((v) => !v)}
                    aria-expanded={isDropdownOpen}
                    aria-haspopup="menu"
                    className="min-h-[44px] flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full border border-studio-border hover:border-studio-primary transition-all duration-200 bg-studio-surface/90 hover:bg-studio-surface cursor-pointer"
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.fullName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-studio-border"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-studio-primary text-studio-text flex items-center justify-center text-sm font-bold">
                        {user.fullName?.charAt(0).toUpperCase() || "U"}
                      </div>
                    )}
                    <span className="text-sm font-semibold text-studio-text max-w-[120px] truncate">
                      {user.fullName?.split(" ").pop()}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-studio-muted transition-transform duration-200 ${
                        isDropdownOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isDropdownOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2.5 w-64 bg-studio-surface rounded-2xl shadow-xl border border-studio-border py-2 animate-fade-in"
                    >
                      <div className="px-4 py-3 border-b border-studio-border/80 bg-studio-cream-soft/50">
                        <p className="text-sm font-semibold text-studio-text truncate">{user.fullName}</p>
                        <p className="text-xs text-studio-muted mt-0.5 truncate">{user.email}</p>
                      </div>

                      <div className="py-1">
                        {user.role === "ADMIN" && (
                          <Link
                            role="menuitem"
                            to="/admin"
                            className="min-h-[44px] flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-studio-accent-dark hover:bg-studio-cream-soft transition-colors duration-150"
                            onClick={() => setIsDropdownOpen(false)}
                          >
                            <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Đến Bảng Quản Trị</span>
                          </Link>
                        )}

                        {user.role === "PHOTOGRAPHER" && (
                          <Link
                            role="menuitem"
                            to="/photographer"
                            className="min-h-[44px] flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-studio-dark hover:bg-studio-cream-soft transition-colors duration-150"
                            onClick={() => setIsDropdownOpen(false)}
                          >
                            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Cổng Nhiếp Ảnh Gia</span>
                          </Link>
                        )}

                        {user.role === "CUSTOMER" &&
                          [
                            { href: "/tai-khoan?tab=profile", label: "Hồ sơ cá nhân", icon: User },
                            { href: "/tai-khoan?tab=bookings", label: "Lịch chụp của tôi", icon: Calendar },
                            { href: "/tai-khoan?tab=albums", label: "Bộ ảnh & Duyệt ảnh", icon: ImageIcon },
                          ].map((item) => {
                            const ItemIcon = item.icon;
                            return (
                              <Link
                                key={item.href}
                                role="menuitem"
                                to={item.href}
                                className="min-h-[44px] flex items-center gap-3 px-4 py-2.5 text-sm text-studio-text hover:bg-studio-cream-soft hover:text-studio-dark transition-colors duration-150"
                                onClick={() => setIsDropdownOpen(false)}
                              >
                                <ItemIcon className="w-4 h-4 text-studio-primary-hover shrink-0" aria-hidden="true" />
                                <span>{item.label}</span>
                              </Link>
                            );
                          })}
                      </div>

                      <div className="border-t border-studio-border/80 mt-1 pt-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="w-full min-h-[44px] flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 transition-colors duration-150 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Đăng xuất</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <Link
                to={loginUrl}
                className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-full text-sm font-semibold border border-studio-dark/35 bg-studio-surface/75 text-studio-dark hover:bg-studio-cream hover:border-studio-primary transition-all duration-200"
              >
                Đăng nhập
              </Link>
            )}
          </div>

          {/* Điều khiển Mobile */}
          <div className="flex md:hidden items-center gap-2">
            {user && <NotificationBell />}
            <button
              type="button"
              className="w-11 h-11 rounded-full border border-studio-border bg-studio-surface/90 text-studio-dark hover:bg-studio-cream-soft flex items-center justify-center transition-colors cursor-pointer"
              onClick={() => setIsMobileOpen((v) => !v)}
              aria-expanded={isMobileOpen}
              aria-label={isMobileOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
            >
              {isMobileOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Ngăn kéo Mobile */}
        {isMobileOpen && (
          <div className="md:hidden bg-studio-surface/98 backdrop-blur-md rounded-2xl mb-4 shadow-xl border border-studio-border overflow-hidden animate-fade-in">
            <div className="p-3.5 space-y-1">
              {NAV_LINKS.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    to={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`min-h-[44px] flex items-center px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? "bg-studio-dark text-white font-semibold"
                        : "text-studio-text hover:bg-studio-cream-soft"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}

              <div className="pt-3 mt-2 border-t border-studio-border space-y-2">
                {user ? (
                  <>
                    <div className="px-4 py-1.5">
                      <p className="text-xs text-studio-muted font-medium">Xin chào,</p>
                      <p className="text-sm font-semibold text-studio-text truncate">{user.fullName}</p>
                    </div>
                    {user.role === "CUSTOMER" && (
                      <>
                        <Link
                          to="/tai-khoan?tab=profile"
                          className="min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-studio-text hover:bg-studio-cream-soft"
                        >
                          <User className="w-4 h-4 text-studio-primary-hover" aria-hidden="true" />
                          <span>Hồ sơ cá nhân</span>
                        </Link>
                        <Link
                          to="/tai-khoan?tab=bookings"
                          className="min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-studio-text hover:bg-studio-cream-soft"
                        >
                          <Calendar className="w-4 h-4 text-studio-primary-hover" aria-hidden="true" />
                          <span>Lịch chụp của tôi</span>
                        </Link>
                        <Link
                          to="/tai-khoan?tab=albums"
                          className="min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-studio-text hover:bg-studio-cream-soft"
                        >
                          <ImageIcon className="w-4 h-4 text-studio-primary-hover" aria-hidden="true" />
                          <span>Bộ ảnh &amp; Duyệt ảnh</span>
                        </Link>
                        <Link
                          to="/dat-lich"
                          className="min-h-[44px] flex items-center justify-center px-4 py-3 rounded-full text-sm font-semibold bg-studio-accent-dark hover:bg-studio-dark text-white text-center shadow-xs transition-colors"
                        >
                          Đặt lịch ngay
                        </Link>
                      </>
                    )}
                    {user.role === "ADMIN" && (
                      <Link
                        to="/admin"
                        className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-3 rounded-full text-sm font-semibold bg-studio-dark text-white text-center shadow-xs"
                      >
                        <Settings className="w-4 h-4" aria-hidden="true" />
                        <span>Đến Bảng Quản Trị</span>
                      </Link>
                    )}
                    {user.role === "PHOTOGRAPHER" && (
                      <Link
                        to="/photographer"
                        className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-3 rounded-full text-sm font-semibold bg-studio-dark text-white text-center shadow-xs"
                      >
                        <Camera className="w-4 h-4" aria-hidden="true" />
                        <span>Cổng Nhiếp Ảnh Gia</span>
                      </Link>
                    )}
                    <div className="pt-1 border-t border-studio-border/70">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full min-h-[44px] flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    <Link
                      to={loginUrl}
                      className="min-h-[44px] flex items-center justify-center px-4 py-2.5 rounded-full text-sm font-semibold border border-studio-dark/35 text-studio-dark hover:bg-studio-cream-soft text-center"
                    >
                      Đăng nhập
                    </Link>
                    <Link
                      to="/dat-lich"
                      className="min-h-[44px] flex items-center justify-center px-4 py-2.5 rounded-full text-sm font-semibold bg-studio-accent-dark hover:bg-studio-dark text-white text-center shadow-xs"
                    >
                      Đặt lịch ngay
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
