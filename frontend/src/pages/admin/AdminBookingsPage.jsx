import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { useToast } from "../../context/ToastContext";
import BookingCalendarView from "../../components/admin/BookingCalendarView";
import AdminCreateBookingModal from "../../components/admin/AdminCreateBookingModal";
import PaginationBar from "../../components/common/PaginationBar";
import { Calendar, Clock, ImageIcon, XCircle, UserCheck, BadgeCheck, List, CalendarDays, Plus } from "lucide-react";

const TABLE_PAGE_SIZE = 10;

const STATUS_MAP = {
  CHO_XAC_NHAN: { label: "Chờ xác nhận cọc", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  DA_COC: { label: "Đã cọc — Chờ ngày chụp", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  DANG_CHUP: { label: "Đang diễn ra ca chụp", cls: "bg-purple-50 text-purple-700 border-purple-200" },
  CHO_DUYET_ANH: { label: "Chờ khách duyệt ảnh", cls: "bg-[#E07A5F]/15 text-[#E07A5F] border-[#E07A5F]/30" },
  DANG_RETOUCH: { label: "Studio đang hậu kỳ", cls: "bg-[#8B9E7B]/20 text-[#3E5C3B] border-[#8B9E7B]/40" },
  HOAN_THANH: { label: "Hoàn tất đơn", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  DA_HUY: { label: "Đã huỷ", cls: "bg-gray-100 text-gray-600 border-gray-200" },
};

export default function AdminBookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [photographers, setPhotographers] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [viewMode, setViewMode] = useState("calendar"); // "calendar" | "table"
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [photographerFilter, setPhotographerFilter] = useState("ALL");
  const [searchDate, setSearchDate] = useState("");
  const [changingBooking, setChangingBooking] = useState(null);
  const [newPhotographerId, setNewPhotographerId] = useState("");
  const [cancellingBooking, setCancellingBooking] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [tablePage, setTablePage] = useState(1);

  const fetchData = useCallback(async () => {
    const [bRes, pRes, lRes] = await Promise.all([
      axiosClient.get("/api/admin/bookings"),
      axiosClient.get("/api/photographers"),
      axiosClient.get("/api/photographers/leaves"),
    ]);
    setBookings(bRes.data?.data || []);
    setPhotographers(pRes.data?.data || []);
    setLeaves(lRes.data?.data || []);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setTablePage(1);
  }, [statusFilter, photographerFilter, searchDate]);

  const filtered = bookings.filter((b) => {
    if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
    if (photographerFilter !== "ALL" && b.photographerId !== photographerFilter) return false;
    if (searchDate) {
      const bDate = String(b.bookingDate).slice(0, 10);
      if (bDate !== searchDate) return false;
    }
    return true;
  });

  const totalTablePages = Math.max(1, Math.ceil(filtered.length / TABLE_PAGE_SIZE));
  const safeTablePage = Math.min(tablePage, totalTablePages);
  const paginatedRows = filtered.slice((safeTablePage - 1) * TABLE_PAGE_SIZE, safeTablePage * TABLE_PAGE_SIZE);

  const handleConfirmDeposit = async (id) => {
    try {
      const res = await axiosClient.patch(`/api/admin/bookings/${id}/confirm-deposit`);
      toast.success(res.data?.message || "Đã duyệt tiền cọc thành công!");
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Duyệt cọc thất bại.");
    }
  };

  const handleConfirmFullPayment = async (b) => {
    const paidAmount = Number(b.paidAmount ?? b.depositAmount ?? 0);
    const remaining = Number(b.remainingAmount ?? Math.max(0, b.totalPrice - paidAmount));
    if (!confirm(`Xác nhận khách hàng "${b.customerName}" đã thanh toán nốt phần còn lại (${formatVND(remaining)}) — đủ 100%?`)) return;
    try {
      const res = await axiosClient.patch(`/api/admin/bookings/${b.id}/confirm-full-payment`);
      toast.success(res.data?.message || "Đã xác nhận quyết toán đủ 100%!");
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Xác nhận quyết toán thất bại.");
    }
  };

  const handleTransition = async (id, status) => {
    try {
      const res = await axiosClient.patch(`/api/admin/bookings/${id}/status`, { status });
      toast.success(res.data?.message || "Đã cập nhật trạng thái đơn.");
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Chuyển trạng thái thất bại.");
    }
  };

  const handleChangePhotographer = async () => {
    if (!changingBooking || !newPhotographerId) return;
    try {
      const res = await axiosClient.patch(`/api/admin/bookings/${changingBooking.id}/photographer`, {
        photographerId: newPhotographerId,
      });
      toast.success(res.data?.message || "Đã đổi nhiếp ảnh gia phụ trách!");
      setChangingBooking(null);
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Đổi thợ ảnh thất bại.");
    }
  };

  const handleCancelBooking = async () => {
    if (!cancellingBooking) return;
    try {
      const res = await axiosClient.patch(`/api/admin/bookings/${cancellingBooking.id}/status`, {
        status: "DA_HUY",
        note: cancelReason || "Khách yêu cầu hủy",
      });
      toast.success(res.data?.message || "Đã hủy đơn đặt lịch.");
      setCancellingBooking(null);
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Huỷ đơn thất bại.");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Vận Hành Lịch Chụp</p>
          <h1 className="text-3xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Quản Lý Đơn Đặt Lịch
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] active:scale-[0.98] text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo đơn từ tư vấn / Tại quầy</span>
          </button>

          <div className="inline-flex items-center p-1 rounded-full bg-white border border-[#DDD8CC] shadow-sm">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "calendar" ? "bg-[#3E5C3B] text-white shadow-sm" : "text-[#4F564D] hover:text-[#1E231D]"
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Lịch biểu trực quan</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "table" ? "bg-[#3E5C3B] text-white shadow-sm" : "text-[#4F564D] hover:text-[#1E231D]"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Danh sách bảng</span>
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-5 border border-[#DDD8CC] shadow-sm flex flex-wrap items-center gap-4">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5]">
          <option value="ALL">Tất cả trạng thái ({bookings.length})</option>
          {Object.entries(STATUS_MAP).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <select value={photographerFilter} onChange={(e) => setPhotographerFilter(e.target.value)} className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5]">
          <option value="ALL">Tất cả thợ chụp</option>
          {photographers.map((p) => (
            <option key={p.id} value={p.id}>{p.fullName}</option>
          ))}
        </select>
        {viewMode === "table" && (
          <>
            <input type="date" value={searchDate} onChange={(e) => setSearchDate(e.target.value)} className="px-3.5 py-1.5 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5]" />
            {searchDate && (
              <button onClick={() => setSearchDate("")} className="text-xs text-[#8C9488] hover:text-[#1E231D] cursor-pointer">Xóa ngày</button>
            )}
          </>
        )}
      </div>

      {viewMode === "calendar" ? (
        <BookingCalendarView
          bookings={filtered}
          leaves={leaves}
          statusMap={STATUS_MAP}
          photographerFilter={photographerFilter}
          onConfirmDeposit={handleConfirmDeposit}
          onConfirmFullPayment={handleConfirmFullPayment}
          onTransition={handleTransition}
          onOpenChangePhotographer={(b) => {
            setChangingBooking(b);
            setNewPhotographerId(b.photographerId);
          }}
        />
      ) : (
      <div className="bg-white rounded-3xl border border-[#DDD8CC] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF9F5] border-b border-[#DDD8CC] text-xs font-semibold uppercase text-[#8C9488]">
              <tr>
                <th className="py-4 px-5">Mã &amp; Khách Hàng</th>
                <th className="py-4 px-5">Gói &amp; Concept</th>
                <th className="py-4 px-5">Ngày &amp; Giờ</th>
                <th className="py-4 px-5">Thợ Ảnh</th>
                <th className="py-4 px-5">Chi Phí &amp; Quyết Toán</th>
                <th className="py-4 px-5">Trạng Thái</th>
                <th className="py-4 px-5 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD8CC]/60">
              {paginatedRows.map((b) => {
                const cfg = STATUS_MAP[b.status] || STATUS_MAP.CHO_XAC_NHAN;
                const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status);
                const paidAmount = Number(b.paidAmount ?? (b.isFullyPaid ? b.totalPrice : isDeposited ? b.depositAmount : 0));
                const remainingAmount = Number(b.remainingAmount ?? Math.max(0, b.totalPrice - paidAmount));
                const canConfirmFullPay = (!b.isFullyPaid || remainingAmount > 0) && isDeposited;
                return (
                  <tr key={b.id} className="hover:bg-[#FAF9F5]">
                    <td className="py-4 px-5">
                      <p className="font-bold text-[#1E231D]">{b.customerName}</p>
                      <p className="text-xs text-[#8C9488]">{b.customerPhone || b.customerEmail}</p>
                      <p className="text-[10px] text-[#8C9488] font-mono">#{b.id.slice(0, 8)}</p>
                    </td>
                    <td className="py-4 px-5">
                      <p className="font-medium">{b.serviceName}</p>
                      {b.conceptName && <p className="text-xs text-[#8B9E7B]"> {b.conceptName}</p>}
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <div className="flex items-center gap-1 font-semibold"><Calendar className="w-3.5 h-3.5 text-[#8B9E7B]" />{new Date(b.bookingDate).toLocaleDateString("vi-VN")}</div>
                      <div className="flex items-center gap-1 text-xs text-[#8C9488]"><Clock className="w-3.5 h-3.5" />{b.timeSlot}</div>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span>{b.photographerName}</span>
                        {b.status !== "HOAN_THANH" && b.status !== "DA_HUY" && (
                          <button
                            onClick={() => {
                              setChangingBooking(b);
                              setNewPhotographerId(b.photographerId);
                            }}
                            className="p-1 text-[#8C9488] hover:text-[#3E5C3B] cursor-pointer"
                            title="Đổi thợ ảnh"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <p className="font-bold text-[#E07A5F]">{formatVND(b.totalPrice)}</p>
                      <p className="text-xs text-[#8C9488]">
                        {isDeposited ? `Đã thu: ${formatVND(paidAmount)}` : `Cọc (30%): ${formatVND(b.depositAmount)}`}
                      </p>
                      {b.isFullyPaid && remainingAmount === 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <BadgeCheck className="w-3.5 h-3.5" />Đã thanh toán 100%
                        </span>
                      ) : (
                        isDeposited && (
                          <span className="text-[11px] text-amber-700 font-medium">
                            Còn thiếu: {formatVND(remainingAmount)}
                          </span>
                        )
                      )}
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${cfg.cls}`}>{cfg.label}</span>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {b.status === "CHO_XAC_NHAN" && (
                          <button onClick={() =>handleConfirmDeposit(b.id)} className="px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 cursor-pointer">Duyệt cọc</button>
                        )}
                        {b.status === "DA_COC" && (
                          <button onClick={() =>handleTransition(b.id, "DANG_CHUP")} className="px-3 py-1.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 cursor-pointer">Bắt đầu chụp</button>
                        )}
                        {b.status === "DANG_CHUP" && (
                          <button onClick={() =>handleTransition(b.id, "CHO_DUYET_ANH")} className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#E07A5F]/15 text-[#E07A5F] border border-[#E07A5F]/30 cursor-pointer">Chụp xong</button>
                        )}
                        {canConfirmFullPay && (
                          <button onClick={() =>handleConfirmFullPayment(b)} className="px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-300 cursor-pointer">
                            Quyết toán 100%
                          </button>
                        )}
                        {b.hasAlbum && b.albumId && (
                          <Link to={`/admin/albums/${b.albumId}`} className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#8B9E7B]/15 text-[#3E5C3B] border border-[#8B9E7B]/30 inline-flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" />Album
                          </Link>
                        )}
                        {b.status !== "HOAN_THANH" && b.status !== "DA_HUY" && (
                          <button onClick={() => { setCancellingBooking(b); setCancelReason(""); }} className="p-1.5 text-neutral-400 hover:text-red-500 cursor-pointer"title="Huỷ đơn">
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={safeTablePage}
          totalPages={totalTablePages}
          totalItems={filtered.length}
          pageSize={TABLE_PAGE_SIZE}
          onPageChange={setTablePage}
          itemLabel="đơn đặt lịch"
        />
      </div>
      )}

      {changingBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <h4 className="font-serif text-lg font-bold">Đổi thợ ảnh phụ trách</h4>
            <select value={newPhotographerId} onChange={(e) =>setNewPhotographerId(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm">
              {photographers.map((p) => (
                <option key={p.id} value={p.id}>{p.fullName}</option>
              ))}
            </select>
            <div className="flex justify-end gap-3">
              <button onClick={() =>setChangingBooking(null)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">Huỷ</button>
              <button onClick={handleChangePhotographer} className="px-5 py-2 rounded-full bg-[#3E5C3B] text-white text-sm font-semibold cursor-pointer">Xác nhận</button>
            </div>
          </div>
        </div>
      )}

      {cancellingBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <h4 className="font-serif text-lg font-bold text-red-600">Xác nhận hủy đơn</h4>
            <textarea rows={2} value={cancelReason} onChange={(e) =>setCancelReason(e.target.value)} placeholder="Lý do hủy đơn..."className="w-full p-3 rounded-xl border border-[#DDD8CC] text-sm" />
            <div className="flex justify-end gap-3">
              <button onClick={() =>setCancellingBooking(null)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">Đóng</button>
              <button onClick={handleCancelBooking} className="px-5 py-2 rounded-full bg-red-600 text-white text-sm font-semibold cursor-pointer">Xác nhận hủy</button>
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <AdminCreateBookingModal
          photographers={photographers}
          onClose={() => setShowCreateModal(false)}
          onCreated={fetchData}
        />
      )}
    </div>
  );
}
