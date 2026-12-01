import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { useToast } from "../../context/ToastContext";
import BookingCalendarView from "../../components/admin/BookingCalendarView";
import { Calendar, Clock, ImageIcon, List, CalendarDays } from "lucide-react";

const STATUS_MAP = {
  CHO_XAC_NHAN: { label: "Chờ khách cọc", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  DA_COC: { label: "Đã cọc — Chờ ngày chụp", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  DANG_CHUP: { label: "Đang diễn ra ca chụp", cls: "bg-purple-50 text-purple-700 border-purple-200" },
  CHO_DUYET_ANH: { label: "Chờ khách duyệt ảnh", cls: "bg-[#E07A5F]/15 text-[#E07A5F] border-[#E07A5F]/30" },
  DANG_RETOUCH: { label: "Đang hậu kỳ / nghiệm thu", cls: "bg-[#8B9E7B]/20 text-[#3E5C3B] border-[#8B9E7B]/40" },
  HOAN_THANH: { label: "Hoàn tất đơn", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  DA_HUY: { label: "Đã huỷ", cls: "bg-gray-100 text-gray-600 border-gray-200" },
};

export default function PhotographerSchedulePage() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [viewMode, setViewMode] = useState("calendar");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const fetchData = useCallback(async () => {
    const [bRes, lRes] = await Promise.all([
      axiosClient.get("/api/photographer/bookings"),
      axiosClient.get("/api/photographer/leaves"),
    ]);
    setBookings(bRes.data?.data || []);
    setLeaves(lRes.data?.data || []);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filtered = bookings.filter((b) => statusFilter === "ALL" || b.status === statusFilter);

  const handleTransition = async (id, status) => {
    try {
      const res = await axiosClient.patch(`/api/photographer/bookings/${id}/status`, { status });
      toast.success(res.data?.message || "Đã cập nhật tiến độ ca chụp.");
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Không thể cập nhật tiến độ ca chụp.");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Lịch Tác Nghiệp Cá Nhân</p>
          <h1 className="text-3xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Lịch Chụp Được Phân Công ({filtered.length})
          </h1>
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-white border border-[#DDD8CC] shadow-sm">
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "calendar" ? "bg-[#3E5C3B] text-white shadow-sm" : "text-[#4F564D]"
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Lịch biểu</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "table" ? "bg-[#3E5C3B] text-white shadow-sm" : "text-[#4F564D]"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Danh sách</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-4 border border-[#DDD8CC] shadow-sm flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5]"
        >
          <option value="ALL">Tất cả trạng thái ({bookings.length})</option>
          {Object.entries(STATUS_MAP).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <p className="text-xs text-[#8C9488]">
          Bạn chỉ nhìn thấy các ca chụp được giao cho mình. Thao tác duyệt cọc và quyết toán do Quản trị viên phụ trách.
        </p>
      </div>

      {viewMode === "calendar" ? (
        <BookingCalendarView
          bookings={filtered}
          leaves={leaves}
          statusMap={STATUS_MAP}
          onTransition={handleTransition}
          albumLinkPrefix="/photographer/albums"
          hideFinancials
        />
      ) : (
        <div className="bg-white rounded-3xl border border-[#DDD8CC] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF9F5] border-b border-[#DDD8CC] text-xs font-semibold uppercase text-[#8C9488]">
                <tr>
                  <th className="py-4 px-5">Khách Hàng</th>
                  <th className="py-4 px-5">Gói &amp; Concept</th>
                  <th className="py-4 px-5">Ngày &amp; Giờ</th>
                  <th className="py-4 px-5">Trạng Thái</th>
                  <th className="py-4 px-5 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDD8CC]/60">
                {filtered.map((b) => {
                  const cfg = STATUS_MAP[b.status] || STATUS_MAP.CHO_XAC_NHAN;
                  return (
                    <tr key={b.id} className="hover:bg-[#FAF9F5]">
                      <td className="py-4 px-5">
                        <p className="font-bold text-[#1E231D]">{b.customerName}</p>
                        <p className="text-xs text-[#8C9488]">{b.customerPhone || "Chưa có SĐT"}</p>
                      </td>
                      <td className="py-4 px-5">
                        <p className="font-medium">{b.serviceName}</p>
                        {b.conceptName && <p className="text-xs text-[#8B9E7B]">{b.conceptName}</p>}
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-1 font-semibold">
                          <Calendar className="w-3.5 h-3.5 text-[#8B9E7B]" />
                          {new Date(b.bookingDate).toLocaleDateString("vi-VN")}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-[#8C9488]">
                          <Clock className="w-3.5 h-3.5" />
                          {b.timeSlot}
                        </div>
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${cfg.cls}`}>
                          {cfg.label}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {b.status === "DA_COC" && (
                            <button
                              type="button"
                              onClick={() => handleTransition(b.id, "DANG_CHUP")}
                              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 cursor-pointer"
                            >
                              Bắt đầu chụp
                            </button>
                          )}
                          {b.status === "DANG_CHUP" && (
                            <button
                              type="button"
                              onClick={() => handleTransition(b.id, "CHO_DUYET_ANH")}
                              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#E07A5F]/15 text-[#E07A5F] border border-[#E07A5F]/30 cursor-pointer"
                            >
                              Chụp xong
                            </button>
                          )}
                          {b.hasAlbum && b.albumId && !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status) && (
                            <Link
                              to={`/photographer/albums/${b.albumId}`}
                              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#8B9E7B]/15 text-[#3E5C3B] border border-[#8B9E7B]/30 inline-flex items-center gap-1"
                            >
                              <ImageIcon className="w-3 h-3" />Album
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
