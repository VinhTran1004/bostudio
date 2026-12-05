import { useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import NotificationBell from "../common/NotificationBell";
import {
  CalendarDays,
  Image as ImageIcon,
  CalendarOff,
  Star,
  Camera,
  LogOut,
  ExternalLink,
  Menu,
  X,
} from "lucide-react";

const MENU_ITEMS = [
  { to: "/photographer", label: "Lịch chụp của tôi", icon: CalendarDays, exact: true },
  { to: "/photographer/albums", label: "Cổng duyệt & Hậu kỳ", icon: ImageIcon },
  { to: "/photographer/leaves", label: "Lịch nghỉ phép", icon: CalendarOff },
  { to: "/photographer/profile", label: "Đánh giá & Hồ sơ", icon: Star },
];

function PhotographerSidebarContent({ pathname, onCloseSidebar, onLogout }) {
  const isActive = (item) => (item.exact ? pathname === item.to : pathname.startsWith(item.to));

  return (
    <div className="flex flex-col h-full bg-[#3E5C3B] text-white">
      <div className="p-6 border-b border-white/10 flex items-center justify-between">
        <Link to="/photographer" className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center">
            <Camera className="w-5 h-5" />
          </span>
          <div>
            <div className="text-lg font-bold leading-none" style={{ fontFamily: "'Playfair Display', serif" }}>
              Bơ Studio
            </div>
            <div className="text-[10px] text-[#B8CABA] uppercase tracking-widest mt-0.5">Nhiếp Ảnh Gia</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={onCloseSidebar}
          aria-label="Đóng thanh điều hướng nhiếp ảnh gia"
          className="lg:hidden p-1 text-white/80 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onCloseSidebar}
              className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
                active ? "bg-white text-[#3E5C3B] shadow-md font-semibold" : "text-white/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-2">
        <Link
          to="/"
          className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-medium text-[#B8CABA] hover:bg-white/10 hover:text-white"
        >
          <ExternalLink className="w-4 h-4" />
          Xem trang khách hàng
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-medium text-red-200 hover:bg-red-500/20 hover:text-white cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Đăng xuất
        </button>
      </div>
    </div>
  );
}

export default function PhotographerLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-[#F4F1EA] flex">
      <aside className="hidden lg:block w-64 flex-shrink-0 fixed inset-y-0 left-0 z-30 shadow-xl">
        <PhotographerSidebarContent
          pathname={pathname}
          onCloseSidebar={() => setSidebarOpen(false)}
          onLogout={handleLogout}
        />
      </aside>

      {sidebarOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Thanh điều hướng nhiếp ảnh gia"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div className="w-64 h-full shadow-2xl">
            <PhotographerSidebarContent
              pathname={pathname}
              onCloseSidebar={() => setSidebarOpen(false)}
              onLogout={handleLogout}
            />
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-[#FAF9F5]/95 backdrop-blur-md border-b border-[#DDD8CC] px-4 sm:px-8 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Mở thanh điều hướng nhiếp ảnh gia"
            className="lg:hidden p-2 rounded-xl hover:bg-[#8B9E7B]/10 text-[#3E5C3B] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="text-xs text-[#8C9488] hidden sm:block">
            Cổng Tác Nghiệp Nhiếp Ảnh Gia — Bơ Studio
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <NotificationBell />
            <div className="text-right">
              <p className="text-xs font-bold text-[#1E231D]">{user?.fullName || "Nhiếp ảnh gia"}</p>
              <p className="text-[11px] text-[#8C9488]">{user?.email}</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-[#3E5C3B] text-white flex items-center justify-center font-bold text-sm">
              {user?.fullName?.charAt(0).toUpperCase() || "P"}
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-8 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
