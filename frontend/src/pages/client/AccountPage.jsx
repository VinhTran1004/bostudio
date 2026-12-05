import { useEffect, useState, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  User,
  Calendar,
  Image as ImageIcon,
  Plus,
  Sparkles,
  CheckSquare,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useAuth } from "../../context/AuthContext";
import ProfileTab from "../../components/account/ProfileTab";
import BookingsTab from "../../components/account/BookingsTab";
import AlbumsTab from "../../components/account/AlbumsTab";

export default function AccountPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "profile";

  const [bookings, setBookings] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAccountData = useCallback(async () => {
    try {
      const [bRes, aRes] = await Promise.all([
        axiosClient.get("/api/bookings/my"),
        axiosClient.get("/api/albums/my?summary=1"),
      ]);
      setBookings(bRes.data?.data || []);
      setAlbums(aRes.data?.data || []);
    } catch (err) {
      console.error("Lỗi tải dữ liệu tài khoản:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAccountData();
  }, [fetchAccountData]);

  const selectedPhotosCount = albums.reduce(
    (acc, a) =>
      acc +
      (a.photosLoaded === false
        ? Number(a.selectedCount || 0)
        : (a.photos || []).filter((p) => p.isSelected).length),
    0
  );

  const tabs = [
    {
      id: "bookings",
      label: "Đơn đặt lịch",
      count: bookings.length,
      icon: Calendar,
    },
    {
      id: "albums",
      label: "Album duyệt ảnh",
      count: albums.length,
      icon: ImageIcon,
    },
    {
      id: "profile",
      label: "Hồ sơ cá nhân",
      count: null,
      icon: User,
    },
  ];

  const switchTab = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  return (
    <div className="min-h-dvh bg-studio-bg">
      {/* Header Editorial Profile & Navigation */}
      <section className="relative overflow-hidden bg-studio-cream-soft border-b border-studio-border">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-studio-cream/80 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 w-72 h-72 rounded-full bg-studio-primary-light/30 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-7 lg:pt-14 lg:pb-9">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end">
            {/* Thông tin khách hàng */}
            <div className="lg:col-span-7 flex items-start gap-4 sm:gap-5 animate-fade-in-up">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName || "Ảnh đại diện khách hàng"}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-studio-border ring-4 ring-studio-surface shadow-sm shrink-0"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-studio-dark text-white ring-4 ring-studio-surface shadow-sm flex items-center justify-center font-serif text-2xl sm:text-3xl font-bold shrink-0"
                >
                  {user?.fullName?.charAt(0).toUpperCase() || "K"}
                </div>
              )}

              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-studio-cream border border-studio-border text-studio-dark text-xs font-semibold tracking-wide mb-2">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Không gian khách hàng Bơ Studio</span>
                </div>
                <h1 className="font-serif text-2xl sm:text-4xl font-bold text-studio-text leading-tight truncate">
                  {user?.fullName || "Tài khoản của tôi"}
                </h1>
                <p className="text-sm text-studio-muted mt-1.5 leading-relaxed">
                  {user?.email ? (
                    <>
                      <span className="font-medium text-studio-text">{user.email}</span>
                      <span className="mx-1.5 text-studio-border" aria-hidden="true">·</span>
                    </>
                  ) : null}
                  Theo dõi lịch chụp, chọn ảnh hậu kỳ và tải bộ ảnh hoàn thiện.
                </p>
              </div>
            </div>

            {/* 3 Thẻ chỉ số nhanh */}
            <div className="lg:col-span-5 grid grid-cols-3 gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-studio-border/80">
              <button
                type="button"
                onClick={() => switchTab("bookings")}
                className="group text-left p-3.5 sm:p-4 rounded-2xl bg-studio-surface border border-studio-border hover:border-studio-primary shadow-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-serif text-2xl sm:text-3xl font-bold text-studio-dark tabular-nums">
                    {bookings.length}
                  </span>
                  <Calendar className="w-4 h-4 text-studio-primary group-hover:text-studio-dark transition-colors shrink-0" aria-hidden="true" />
                </div>
                <span className="text-xs font-medium text-studio-muted block">
                  Đơn đặt lịch
                </span>
              </button>

              <button
                type="button"
                onClick={() => switchTab("albums")}
                className="group text-left p-3.5 sm:p-4 rounded-2xl bg-studio-surface border border-studio-border hover:border-studio-primary shadow-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-serif text-2xl sm:text-3xl font-bold text-studio-accent-dark tabular-nums">
                    {albums.length}
                  </span>
                  <ImageIcon className="w-4 h-4 text-studio-accent-dark shrink-0" aria-hidden="true" />
                </div>
                <span className="text-xs font-medium text-studio-muted block">
                  Bộ ảnh
                </span>
              </button>

              <button
                type="button"
                onClick={() => switchTab("albums")}
                className="group text-left p-3.5 sm:p-4 rounded-2xl bg-studio-surface border border-studio-border hover:border-studio-primary shadow-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2"
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-serif text-2xl sm:text-3xl font-bold text-studio-text tabular-nums">
                    {selectedPhotosCount}
                  </span>
                  <CheckSquare className="w-4 h-4 text-studio-primary group-hover:text-studio-dark transition-colors shrink-0" aria-hidden="true" />
                </div>
                <span className="text-xs font-medium text-studio-muted block">
                  Ảnh chọn sửa
                </span>
              </button>
            </div>
          </div>

          {/* Thanh chuyển Tab & Nút đặt lịch mới */}
          <div className="mt-7 pt-5 border-t border-studio-border flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Danh mục trang tài khoản"
              className="flex flex-wrap items-center gap-2"
            >
              {tabs.map((tab) => {
                const TabIcon = tab.icon;
                const active = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`account-tab-${tab.id}`}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    aria-controls={`account-panel-${tab.id}`}
                    onClick={() => switchTab(tab.id)}
                    className={`inline-flex items-center gap-2 min-h-[44px] px-4 sm:px-5 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-primary focus-visible:ring-offset-2 ${
                      active
                        ? "bg-studio-dark text-white shadow-sm"
                        : "bg-studio-surface border border-studio-border text-studio-muted hover:border-studio-primary hover:text-studio-text"
                    }`}
                  >
                    <TabIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                    {tab.count !== null && (
                      <span
                        className={`inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-xs font-bold tabular-nums ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-studio-cream text-studio-dark"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <Link
              to="/dat-lich"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-studio-accent-dark hover:bg-studio-accent active:scale-[0.98] text-white text-sm font-semibold whitespace-nowrap shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent-dark focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Đặt lịch chụp mới</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Nội dung từng Tab */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-12">
        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="space-y-4 animate-pulse"
          >
            <div className="h-28 rounded-3xl bg-studio-surface border border-studio-border" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="h-56 rounded-3xl bg-studio-surface border border-studio-border" />
              <div className="h-56 rounded-3xl bg-studio-surface border border-studio-border" />
            </div>
            <span className="sr-only">Đang tải dữ liệu tài khoản...</span>
          </div>
        ) : (
          <div
            id={`account-panel-${currentTab}`}
            role="tabpanel"
            aria-labelledby={`account-tab-${currentTab}`}
          >
            {currentTab === "profile" && user && <ProfileTab user={user} />}
            {currentTab === "bookings" && (
              <BookingsTab bookings={bookings} onRefresh={fetchAccountData} />
            )}
            {currentTab === "albums" && (
              <AlbumsTab albums={albums} onRefresh={fetchAccountData} />
            )}
          </div>
        )}
      </section>
    </div>
  );
}
