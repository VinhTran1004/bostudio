import { useEffect, useState, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { User, Calendar, Image as ImageIcon, Plus } from "lucide-react";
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
    { id: "profile", label: "Hồ sơ cá nhân", icon: User },
    { id: "bookings", label: `Lịch chụp của tôi (${bookings.length})`, icon: Calendar },
    { id: "albums", label: `Bộ ảnh & Duyệt ảnh (${albums.length})`, icon: ImageIcon },
  ];

  return (
    <div className="min-h-screen bg-[#F4F1EA]">
      {/* Phần đầu trang Editorial: thông tin khách hàng + 3 chỉ số sống + thanh chuyển tab */}
      <section className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 lg:pt-16 lg:pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 flex items-start gap-4 sm:gap-5 animate-fade-in-up">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-[#DDD8CC] shrink-0"
                />
              ) : (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#3E5C3B] text-white flex items-center justify-center font-serif text-2xl sm:text-3xl font-bold shrink-0">
                  {user?.fullName?.charAt(0).toUpperCase() || "K"}
                </div>
              )}

              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3E5C3B] mb-1.5">
                  Không Gian Khách Hàng
                </p>
                <h1
                  className="text-3xl sm:text-4xl font-bold text-[#1E231D] leading-tight truncate"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  {user?.fullName || "Tài khoản của tôi"}
                </h1>
                <p className="text-xs sm:text-sm text-[#4F564D] mt-1.5">
                  {user?.email} · Theo dõi lịch chụp, chọn ảnh hậu kỳ và tải bộ ảnh hoàn thiện.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-3 gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#DDD8CC]">
              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC]">
                <span className="block font-serif text-2xl font-bold text-[#3E5C3B]">{bookings.length}</span>
                <span className="text-xs text-[#4F564D] mt-0.5 block">Lịch chụp</span>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC]">
                <span className="block font-serif text-2xl font-bold text-[#E07A5F]">{albums.length}</span>
                <span className="text-xs text-[#4F564D] mt-0.5 block">Bộ ảnh</span>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F1EA] border border-[#DDD8CC]">
                <span className="block font-serif text-2xl font-bold text-[#1E231D]">{selectedPhotosCount}</span>
                <span className="text-xs text-[#4F564D] mt-0.5 block">Ảnh chọn sửa</span>
              </div>
            </div>
          </div>

          {/* Thanh chuyển tab & nút đặt lịch mới */}
          <div className="mt-8 pt-6 border-t border-[#DDD8CC] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const TabIcon = tab.icon;
                const active = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSearchParams({ tab: tab.id })}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? "bg-[#3E5C3B] text-white shadow-sm"
                        : "bg-white border border-[#DDD8CC] text-[#4F564D] hover:border-[#8B9E7B] hover:text-[#1E231D]"
                    }`}
                  >
                    <TabIcon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <Link
              to="/dat-lich"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shadow-sm transition-all"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Đặt lịch chụp mới</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Nội dung từng Tab */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        {loading ? (
          <div className="py-16 text-center text-sm text-[#8C9488]">Đang tải dữ liệu tài khoản...</div>
        ) : (
          <>
            {currentTab === "profile" && user && <ProfileTab user={user} />}
            {currentTab === "bookings" && <BookingsTab bookings={bookings} onRefresh={fetchAccountData} />}
            {currentTab === "albums" && <AlbumsTab albums={albums} onRefresh={fetchAccountData} />}
          </>
        )}
      </section>
    </div>
  );
}
