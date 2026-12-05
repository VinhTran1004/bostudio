import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import NotificationBell from "../common/NotificationBell";
import {
  LayoutDashboard,
  CalendarDays,
  Image as ImageIcon,
  Camera,
  Sparkles,
  Users,
  UserCircle,
  LogOut,
  ExternalLink,
  Menu,
  X,
  History,
  ChevronRight,
} from "lucide-react";

const MENU_GROUPS = [
  {
    id: "overview",
    label: "Tổng quan",
    items: [
      {
        to: "/admin",
        label: "Tổng quan",
        pageTitle: "Tổng quan vận hành",
        icon: LayoutDashboard,
        exact: true,
      },
    ],
  },
  {
    id: "operations",
    label: "Vận hành",
    items: [
      {
        to: "/admin/bookings",
        label: "Đơn đặt lịch",
        pageTitle: "Quản lý đơn đặt lịch",
        icon: CalendarDays,
      },
      {
        to: "/admin/albums",
        label: "Cổng duyệt ảnh",
        pageTitle: "Cổng duyệt ảnh",
        icon: ImageIcon,
      },
    ],
  },
  {
    id: "catalog",
    label: "Danh mục",
    items: [
      {
        to: "/admin/services",
        label: "Gói dịch vụ",
        pageTitle: "Quản lý gói dịch vụ",
        icon: Sparkles,
      },
      {
        to: "/admin/concepts",
        label: "Quản lý Concept",
        pageTitle: "Quản lý Concept",
        icon: Camera,
      },
      {
        to: "/admin/photographers",
        label: "Nhiếp ảnh gia",
        pageTitle: "Đội ngũ nhiếp ảnh gia",
        icon: UserCircle,
      },
    ],
  },
  {
    id: "system",
    label: "Hệ thống",
    items: [
      {
        to: "/admin/customers",
        label: "Người dùng",
        pageTitle: "Quản lý người dùng",
        icon: Users,
      },
      {
        to: "/admin/audit-logs",
        label: "Nhật ký hoạt động",
        pageTitle: "Nhật ký hoạt động",
        icon: History,
      },
    ],
  },
];

function resolveActiveSection(pathname) {
  if (/^\/admin\/albums\/[^/]+/.test(pathname)) {
    return {
      groupLabel: "Vận hành",
      pageTitle: "Chi tiết album ảnh",
    };
  }

  for (const group of MENU_GROUPS) {
    for (const item of group.items) {
      const matched = item.exact
        ? pathname === item.to
        : pathname === item.to || pathname.startsWith(`${item.to}/`);
      if (matched) {
        return {
          groupLabel: group.label,
          pageTitle: item.pageTitle || item.label,
        };
      }
    }
  }

  return {
    groupLabel: "Tổng quan",
    pageTitle: "Quản trị Bơ Studio",
  };
}

function AdminSidebarContent({ pathname, onCloseSidebar, onLogout, isMobile = false }) {
  const isActive = (item) =>
    item.exact
      ? pathname === item.to
      : pathname === item.to || pathname.startsWith(`${item.to}/`);

  return (
    <div className="flex flex-col h-full bg-[var(--admin-surface)] text-[var(--admin-text)] border-r border-[var(--admin-border)]">
      {/* Brand Header */}
      <div className="h-16 px-5 border-b border-[var(--admin-border)] flex items-center justify-between shrink-0">
        <Link
          to="/admin"
          onClick={onCloseSidebar}
          className="flex items-center gap-3 min-h-[44px] rounded-xl focus-visible:outline-2 focus-visible:outline-[var(--admin-primary-deep)]"
        >
          <span className="w-9 h-9 rounded-xl bg-[var(--admin-primary-deep)] text-[var(--admin-sage-soft)] flex items-center justify-center shadow-xs shrink-0">
            <Camera className="w-[18px] h-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div
              className="text-base font-bold leading-tight text-[var(--admin-primary-deep)] truncate"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Bơ Studio
            </div>
            <div className="text-[11px] font-semibold text-[var(--admin-muted)] tracking-wide">
              Quản trị vận hành
            </div>
          </div>
        </Link>

        {isMobile && (
          <button
            type="button"
            onClick={onCloseSidebar}
            aria-label="Đóng thanh điều hướng quản trị"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl text-[var(--admin-muted)] hover:bg-[var(--admin-sage-tint)] hover:text-[var(--admin-primary-deep)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav
        aria-label="Điều hướng quản trị"
        className="flex-1 px-3 py-4 space-y-5 overflow-y-auto"
      >
        {MENU_GROUPS.map((group) => (
          <div key={group.id} className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--admin-muted)]">
              {group.label}
            </div>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={onCloseSidebar}
                      aria-current={active ? "page" : undefined}
                      className={`group relative flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm transition-colors ${
                        active
                          ? "bg-[var(--admin-sage-soft)] text-[var(--admin-primary-deep)] font-semibold border border-[var(--admin-border)] shadow-2xs"
                          : "text-[var(--admin-muted)] hover:bg-[var(--admin-sage-tint)] hover:text-[var(--admin-text)] font-medium border border-transparent"
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[var(--admin-primary)]"
                        />
                      )}
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                          active
                            ? "text-[var(--admin-primary-deep)]"
                            : "text-[var(--admin-muted)] group-hover:text-[var(--admin-primary-deep)]"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate flex-1">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom Actions */}
      <div className="p-3 border-t border-[var(--admin-border)] bg-[var(--admin-sage-tint)]/55 space-y-1.5 shrink-0">
        <Link
          to="/"
          onClick={onCloseSidebar}
          className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[var(--admin-primary-deep)] hover:bg-[var(--admin-sage-soft)] transition-colors"
        >
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Về trang khách</span>
        </Link>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 hover:text-red-800 border border-transparent hover:border-red-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeSection = resolveActiveSection(pathname);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="admin-theme min-h-dvh bg-[var(--admin-bg)] text-[var(--admin-text)] flex">
      {/* Skip Link for Keyboard Users */}
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[var(--admin-primary-deep)] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Chuyển đến nội dung chính
      </a>

      {/* Desktop Fixed Sidebar */}
      <aside
        aria-label="Thanh điều hướng quản trị"
        className="hidden lg:block w-[268px] shrink-0 fixed inset-y-0 left-0 z-30"
      >
        <AdminSidebarContent
          pathname={pathname}
          onCloseSidebar={() => setSidebarOpen(false)}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Thanh điều hướng quản trị"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div className="w-[280px] max-w-[85vw] h-full shadow-2xl animate-fade-in">
            <AdminSidebarContent
              pathname={pathname}
              onCloseSidebar={() => setSidebarOpen(false)}
              onLogout={handleLogout}
              isMobile
            />
          </div>
          <button
            type="button"
            aria-label="Đóng thanh điều hướng quản trị"
            onClick={() => setSidebarOpen(false)}
            className="flex-1 bg-[#1C261B]/45 cursor-pointer"
          />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 lg:pl-[268px] flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-[var(--admin-surface)]/95 border-b border-[var(--admin-border)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Left: Mobile Trigger & Active Section Context */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Mở thanh điều hướng quản trị"
              aria-expanded={sidebarOpen}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] hover:bg-[var(--admin-sage-tint)] text-[var(--admin-primary-deep)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-[var(--admin-muted)] leading-none mb-1">
                <span>Bơ Studio</span>
                <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{activeSection.groupLabel}</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-[var(--admin-text)] truncate leading-tight">
                {activeSection.pageTitle}
              </p>
            </div>
          </div>

          {/* Right: Notifications & Admin Identity */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <NotificationBell />

            <div
              aria-hidden="true"
              className="hidden md:block h-6 w-px bg-[var(--admin-border)]"
            />

            <div className="flex items-center gap-2.5">
              <div className="hidden md:block text-right min-w-0">
                <p className="text-xs font-bold text-[var(--admin-text)] truncate max-w-[160px] leading-tight">
                  {user?.fullName || "Quản trị viên"}
                </p>
                <p className="text-[11px] text-[var(--admin-muted)] truncate max-w-[160px] leading-tight mt-0.5">
                  {user?.email || "admin@bostudio.vn"}
                </p>
              </div>
              <div
                aria-hidden="true"
                className="w-10 h-10 rounded-full bg-[var(--admin-primary-deep)] text-[var(--admin-sage-soft)] flex items-center justify-center font-bold text-sm shrink-0 border border-[var(--admin-border)]"
              >
                {user?.fullName?.charAt(0).toUpperCase() || "A"}
              </div>
            </div>
          </div>
        </header>

        <main
          id="admin-main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto focus:outline-none"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
