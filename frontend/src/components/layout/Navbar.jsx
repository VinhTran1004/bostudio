import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Camera, Settings, User, Calendar, Image as ImageIcon, LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import NotificationBell from "../common/NotificationBell";

const NAV_LINKS = [
  { href: "/", label: "Trang chủ" },
  { href: "/dich-vu", label: "Dịch vụ" },
  { href: "/gallery", label: "Thư viện Concept" },
  { href: "/nhiep-anh-gia", label: "Đội ngũ" },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleScroll = () =>setIsScrolled(window.scrollY >20);
    window.addEventListener("scroll", handleScroll);
    return () =>window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () =>document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  const isActive = (href) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href.split("?")[0]);
  };

  const handleLogout = () => {
    logout();
    setIsDropdownOpen(false);
    setIsMobileOpen(false);
    navigate("/");
  };

  if (pathname.startsWith("/admin") || pathname.startsWith("/photographer")) return null;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-[#F4F1EA]/95 backdrop-blur-md shadow-sm border-b border-[#DDD8CC]"
          : "bg-[#F4F1EA]/85 backdrop-blur-md border-b border-[#DDD8CC]/50"
      }`}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          <Link to="/" className="flex items-center gap-2.5 group">
            <span className="w-9 h-9 rounded-xl bg-[#3E5C3B] text-white flex items-center justify-center transition-transform group-hover:scale-105 duration-200 shadow-sm">
              <Camera className="w-5 h-5" />
            </span>
            <div className="flex flex-col leading-none">
              <span
                className="text-lg font-bold tracking-wide text-[#3E5C3B]"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                Bơ Studio
              </span>
              <span className="text-[10px] text-[#8B9E7B] tracking-widest uppercase font-medium">
                Photography
              </span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                  isActive(link.href)
                    ? "bg-[#8B9E7B] text-white"
                    : "text-[#4F564D] hover:bg-[#8B9E7B]/10 hover:text-[#3E5C3B]"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-3">
            {user?.role === "ADMIN" ? (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold bg-[#3E5C3B] text-white hover:bg-[#2F462D] transition-all duration-200 shadow-sm"
              >
                <Settings className="w-4 h-4" />
                <span>Bảng Quản Trị</span>
              </Link>
            ) : user?.role === "PHOTOGRAPHER" ? (
              <Link
                to="/photographer"
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold bg-[#3E5C3B] text-white hover:bg-[#2F462D] transition-all duration-200 shadow-sm"
              >
                <Camera className="w-4 h-4" />
                <span>Cổng Nhiếp Ảnh Gia</span>
              </Link>
            ) : (
              <Link
                to="/dat-lich"
                className="px-5 py-2 rounded-full text-sm font-semibold bg-[#E07A5F] text-white hover:bg-[#C8644A] transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5"
              >
                Đặt lịch ngay
              </Link>
            )}

            {user ? (
              <div className="flex items-center gap-2.5">
                <NotificationBell />
                <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() =>setIsDropdownOpen(!isDropdownOpen)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-full border border-[#8B9E7B]/40 hover:border-[#8B9E7B] transition-all duration-200 bg-white/60 hover:bg-white cursor-pointer"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover border border-[#8B9E7B]/40"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#8B9E7B] flex items-center justify-center text-white text-sm font-bold">
                      {user.fullName?.charAt(0).toUpperCase() || "U"}
                    </div>
                  )}
                  <span className="text-sm font-medium text-[#1E231D] max-w-[120px] truncate">
                    {user.fullName?.split(" ").pop()}
                  </span>
                  <svg
                    className={`w-4 h-4 text-[#8B9E7B] transition-transform duration-200 ${
                      isDropdownOpen ? "rotate-180" : ""
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round"strokeLinejoin="round"strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#DDD8CC] py-2 animate-fade-in">
                    <div className="px-4 py-3 border-b border-[#DDD8CC]">
                      <p className="text-sm font-semibold text-[#1E231D]">{user.fullName}</p>
                      <p className="text-xs text-[#8C9488] mt-0.5">{user.email}</p>
                    </div>

                    {user.role === "ADMIN" && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-[#E07A5F] hover:bg-[#E07A5F]/10 transition-colors duration-150"
                        onClick={() => setIsDropdownOpen(false)}
                      >
                        <Settings className="w-4 h-4" />
                        <span>Đến Bảng Quản Trị</span>
                      </Link>
                    )}

                    {user.role === "PHOTOGRAPHER" && (
                      <Link
                        to="/photographer"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-[#3E5C3B] hover:bg-[#8B9E7B]/10 transition-colors duration-150"
                        onClick={() => setIsDropdownOpen(false)}
                      >
                        <Camera className="w-4 h-4" />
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
                            to={item.href}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm text-[#4F564D] hover:bg-[#F4F1EA] hover:text-[#1E231D] transition-colors duration-150"
                            onClick={() => setIsDropdownOpen(false)}
                          >
                            <ItemIcon className="w-4 h-4 text-[#8B9E7B]" />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}

                    <div className="border-t border-[#DDD8CC] mt-2 pt-2">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors duration-150 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </div>
                )}
                </div>
              </div>
            ) : (
              <Link
                to="/dang-nhap"
                className="px-5 py-2 rounded-full text-sm font-medium border border-[#8B9E7B] text-[#3E5C3B] hover:bg-[#8B9E7B] hover:text-white transition-all duration-200"
              >
                Đăng nhập
              </Link>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            {user && <NotificationBell />}
            <button
              className="p-2 rounded-xl hover:bg-[#8B9E7B]/10 transition-colors"
              onClick={() =>setIsMobileOpen(!isMobileOpen)}
              aria-label="Mở menu"
            >
              <div className="w-6 space-y-1.5">
                <span className={`block h-0.5 bg-[#3E5C3B] transition-all duration-300 ${isMobileOpen ? "rotate-45 translate-y-2" : ""}`} />
                <span className={`block h-0.5 bg-[#3E5C3B] transition-all duration-300 ${isMobileOpen ? "opacity-0" : ""}`} />
                <span className={`block h-0.5 bg-[#3E5C3B] transition-all duration-300 ${isMobileOpen ? "-rotate-45 -translate-y-2" : ""}`} />
              </div>
            </button>
          </div>
        </div>

        {isMobileOpen && (
          <div className="md:hidden bg-white/95 backdrop-blur-md rounded-2xl mb-4 shadow-lg border border-[#DDD8CC] overflow-hidden animate-fade-in">
            <div className="p-4 space-y-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`block px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                    isActive(link.href) ? "bg-[#8B9E7B] text-white" : "text-[#4F564D] hover:bg-[#F4F1EA]"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              <div className="pt-3 border-t border-[#DDD8CC] space-y-2">
                {user ? (
                  <>
                    <p className="text-xs text-[#8C9488] px-4 font-medium">Xin chào, {user.fullName}</p>
                    {user.role === "CUSTOMER" && (
                      <>
                        <Link to="/tai-khoan?tab=profile" className="block px-4 py-2.5 rounded-xl text-sm font-medium text-[#4F564D] hover:bg-[#F4F1EA]">Hồ sơ cá nhân</Link>
                        <Link to="/tai-khoan?tab=bookings" className="block px-4 py-2.5 rounded-xl text-sm font-medium text-[#4F564D] hover:bg-[#F4F1EA]">Lịch chụp của tôi</Link>
                        <Link to="/tai-khoan?tab=albums" className="block px-4 py-2.5 rounded-xl text-sm font-medium text-[#4F564D] hover:bg-[#F4F1EA]">Bộ ảnh &amp; Duyệt ảnh</Link>
                        <Link to="/dat-lich" className="block px-4 py-3 rounded-xl text-sm font-semibold bg-[#E07A5F] text-white text-center shadow-sm">Đặt lịch ngay</Link>
                      </>
                    )}
                    {user.role === "ADMIN" && (
                      <Link to="/admin" className="block px-4 py-3 rounded-xl text-sm font-semibold bg-[#3E5C3B] text-white text-center shadow-sm">Đến Bảng Quản Trị</Link>
                    )}
                    {user.role === "PHOTOGRAPHER" && (
                      <Link to="/photographer" className="block px-4 py-3 rounded-xl text-sm font-semibold bg-[#3E5C3B] text-white text-center shadow-sm">Cổng Nhiếp Ảnh Gia</Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 text-left px-4 py-3 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Đăng xuất</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/dang-nhap"className="block px-4 py-3 rounded-xl text-sm font-medium border border-[#8B9E7B] text-[#3E5C3B] text-center">Đăng nhập</Link>
                    <Link to="/dat-lich"className="block px-4 py-3 rounded-xl text-sm font-semibold bg-[#E07A5F] text-white text-center">Đặt lịch ngay</Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
