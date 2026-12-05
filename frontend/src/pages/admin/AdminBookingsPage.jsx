import { useEffect, useState, useCallback, useMemo, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { useToast } from "../../context/ToastContext";
import BookingCalendarView from "../../components/admin/BookingCalendarView";
import PaginationBar from "../../components/common/PaginationBar";
import { Calendar, Clock, ImageIcon, XCircle, UserCheck, BadgeCheck, List, CalendarDays, Plus, CreditCard, Building2, Loader2, AlertCircle } from "lucide-react";

const AdminCreateBookingModal = lazy(() => import("../../components/admin/AdminCreateBookingModal"));

const TABLE_PAGE_SIZE = 10;

const STATUS_MAP = {
  CHO_XAC_NHAN: { label: "Chờ xác nhận cọc", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  DA_COC: { label: "Đã cọc — Chờ ngày chụp", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  DANG_CHUP: { label: "Đang diễn ra ca chụp", cls: "bg-purple-50 text-purple-700 border-purple-200" },
  CHO_DUYET_ANH: { label: "Chờ khách duyệt ảnh", cls: "bg-[#E07A5F]/15 text-[#E07A5F] border-[#E07A5F]/30" },
  DANG_RETOUCH: { label: "Studio đang hậu kỳ", cls: "bg-[#8B9E7B]/20 text-[#3E5C3B] border-[#8B9E7B]/40" },
  HOAN_THANH: { label: "Hoàn tất đơn", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  DA_HUY: { label: "Đã huỷ lịch", cls: "bg-gray-100 text-gray-600 border-gray-200" },
};

const DEPOSIT_STATUS_MAP = {
  CHUA_COC: { label: "Chưa cọc", cls: "bg-neutral-50 text-neutral-600 border-neutral-200" },
  DA_COC: { label: "Đã nhận cọc", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  CHO_HOAN_TIEN: { label: "Chờ hoàn tiền", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  DA_HOAN_TIEN: { label: "Đã hoàn tiền", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  BAO_LUU: { label: "Bảo lưu cọc", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  DA_SU_DUNG_BAO_LUU: { label: "Đã dùng cho đơn mới", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  HET_HAN_BAO_LUU: { label: "Hết hạn bảo lưu", cls: "bg-neutral-100 text-neutral-600 border-neutral-200" },
  MAT_COC: { label: "Mất cọc", cls: "bg-red-50 text-red-700 border-red-200" },
  DA_QUYET_TOAN: { label: "Đã quyết toán 100%", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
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
  const [adminCancelType, setAdminCancelType] = useState("LOI_STUDIO");
  const [adminCancelResolution, setAdminCancelResolution] = useState("REFUND");
  const [cancelReason, setCancelReason] = useState("");
  const [reviewingException, setReviewingException] = useState(null);
  const [exceptionNote, setExceptionNote] = useState("");
  const [refundingBooking, setRefundingBooking] = useState(null);
  const [refundMethod, setRefundMethod] = useState("VNPAY");
  const [refundTransferRef, setRefundTransferRef] = useState("");
  const [refundNote, setRefundNote] = useState("");
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const [refundError, setRefundError] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [tablePage, setTablePage] = useState(1);

  const fetchData = useCallback(async () => {
    try {
      const [bRes, pRes, lRes] = await Promise.all([
        axiosClient.get("/api/admin/bookings"),
        axiosClient.get("/api/photographers"),
        axiosClient.get("/api/photographers/leaves"),
      ]);
      setBookings(bRes.data?.data || []);
      setPhotographers(pRes.data?.data || []);
      setLeaves(lRes.data?.data || []);
    } catch (err) {
      toast.error(err?.response?.data?.error || "Không thể tải danh sách đơn đặt lịch.");
    }
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setTablePage(1);
  }, [statusFilter, photographerFilter, searchDate]);

  const pendingFinancialCount = useMemo(
    () =>
      bookings.filter(
        (b) => b.depositStatus === "CHO_HOAN_TIEN" || b.cancelReviewStatus === "CHO_DUYET_NGOAI_LE"
      ).length,
    [bookings]
  );

  const filtered = useMemo(
    () =>
      bookings.filter((b) => {
        if (statusFilter === "PENDING_FINANCIAL") {
          if (b.depositStatus !== "CHO_HOAN_TIEN" && b.cancelReviewStatus !== "CHO_DUYET_NGOAI_LE") return false;
        } else if (statusFilter !== "ALL" && b.status !== statusFilter) {
          return false;
        }
        if (photographerFilter !== "ALL" && b.photographerId !== photographerFilter) return false;
        if (searchDate) {
          const bDate = String(b.bookingDate).slice(0, 10);
          if (bDate !== searchDate) return false;
        }
        return true;
      }),
    [bookings, statusFilter, photographerFilter, searchDate]
  );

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
      const res = await axiosClient.patch(`/api/admin/bookings/${cancellingBooking.id}/admin-cancel`, {
        cancelType: adminCancelType,
        resolution: adminCancelResolution,
        reason: cancelReason || undefined,
      });
      toast.success(res.data?.message || "Đã hủy đơn đặt lịch.");
      setCancellingBooking(null);
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Huỷ đơn thất bại.");
    }
  };

  const handleReviewException = async (decision) => {
    if (!reviewingException) return;
    try {
      const res = await axiosClient.patch(`/api/admin/bookings/${reviewingException.id}/review-cancellation`, {
        decision,
        adminNote: exceptionNote,
      });
      toast.success(res.data?.message || "Đã cập nhật kết quả duyệt ngoại lệ.");
      setReviewingException(null);
      setExceptionNote("");
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Duyệt ngoại lệ thất bại.");
    }
  };

  const openRefundModal = (b) => {
    setRefundingBooking(b);
    setRefundMethod(b.vnpayDepositTx ? "VNPAY" : "MANUAL");
    setRefundTransferRef("");
    setRefundNote("");
    setRefundError("");
  };

  const closeRefundModal = () => {
    if (refundSubmitting) return;
    setRefundingBooking(null);
    setRefundError("");
  };

  useEffect(() => {
    if (!refundingBooking) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !refundSubmitting) {
        setRefundingBooking(null);
        setRefundError("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [refundingBooking, refundSubmitting]);

  const handleSubmitRefund = async (e) => {
    e?.preventDefault();
    if (!refundingBooking || refundSubmitting) return;
    setRefundSubmitting(true);
    setRefundError("");
    try {
      const res = await axiosClient.patch(`/api/admin/bookings/${refundingBooking.id}/confirm-refund`, {
        refundMethod,
        transferRef: refundMethod === "MANUAL" ? refundTransferRef.trim() : "",
        note: refundNote.trim(),
      });
      toast.success(res.data?.message || "Đã hoàn tiền thành công!");
      setRefundingBooking(null);
      fetchData();
    } catch (err) {
      const msg = err?.response?.data?.error || "Hoàn tiền thất bại. Vui lòng thử lại.";
      setRefundError(msg);
      toast.error(msg);
    } finally {
      setRefundSubmitting(false);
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
          <option value="PENDING_FINANCIAL">Chờ hoàn tiền / Duyệt ngoại lệ ({pendingFinancialCount})</option>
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
                      <div className="flex flex-col items-start gap-1.5">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${cfg.cls}`}>{cfg.label}</span>
                        {b.cancelReviewStatus === "CHO_DUYET_NGOAI_LE" ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border bg-purple-50 text-purple-700 border-purple-200">
                            Chờ duyệt ngoại lệ
                          </span>
                        ) : (
                          DEPOSIT_STATUS_MAP[b.depositStatus] && (
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${DEPOSIT_STATUS_MAP[b.depositStatus].cls}`}>
                              {DEPOSIT_STATUS_MAP[b.depositStatus].label}
                              {b.refundAmount > 0 && ` · ${formatVND(b.refundAmount)}`}
                              {b.depositStatus === "BAO_LUU" && b.creditExpiresAt && ` (đến ${b.creditExpiresAt})`}
                            </span>
                          )
                        )}
                      </div>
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
                        {b.cancelReviewStatus === "CHO_DUYET_NGOAI_LE" && (
                          <button
                            onClick={() => { setReviewingException(b); setExceptionNote(""); }}
                            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-300 hover:bg-purple-100 cursor-pointer"
                          >
                            Duyệt ngoại lệ
                          </button>
                        )}
                        {b.depositStatus === "CHO_HOAN_TIEN" && (
                          <button
                            onClick={() => openRefundModal(b)}
                            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 cursor-pointer"
                          >
                            Hoàn tiền cọc
                          </button>
                        )}
                        {b.hasAlbum && b.albumId && (
                          <Link to={`/admin/albums/${b.albumId}`} className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#8B9E7B]/15 text-[#3E5C3B] border border-[#8B9E7B]/30 inline-flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" />Album
                          </Link>
                        )}
                        {b.status !== "HOAN_THANH" && b.status !== "DA_HUY" && (
                          <button
                            onClick={() => {
                              setCancellingBooking(b);
                              setAdminCancelType(b.status === "CHO_XAC_NHAN" ? "KHACH_HUY" : "LOI_STUDIO");
                              setAdminCancelResolution("REFUND");
                              setCancelReason("");
                            }}
                            className="p-1.5 text-neutral-400 hover:text-red-500 cursor-pointer"
                            title="Huỷ đơn / Đánh dấu No-show"
                          >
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
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setCancellingBooking(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div>
              <h4 className="font-serif text-lg font-bold text-red-600">Xử Lý Hủy Đơn / No-show</h4>
              <p className="text-xs text-[#8C9488] mt-0.5">
                {cancellingBooking.customerName} · #{cancellingBooking.id.slice(0, 8).toUpperCase()}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-semibold text-[#1E231D]">Phân loại nguyên nhân hủy:</label>
              <select
                value={adminCancelType}
                onChange={(e) => setAdminCancelType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] text-sm"
              >
                <option value="LOI_STUDIO">Lỗi từ phía Studio (Ưu tiên hoàn 100% cọc)</option>
                {cancellingBooking.status !== "CHO_XAC_NHAN" && (
                  <option value="NO_SHOW">Khách không đến chụp — No-show (Mất 100% cọc)</option>
                )}
                <option value="KHACH_HUY">Hủy hộ khách hàng</option>
              </select>
            </div>

            {adminCancelType === "KHACH_HUY" && cancellingBooking.status !== "CHO_XAC_NHAN" && (
              <div className="space-y-2 text-xs">
                <label className="block font-semibold text-[#1E231D]">Phương án xử lý tiền cọc:</label>
                <select
                  value={adminCancelResolution}
                  onChange={(e) => setAdminCancelResolution(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] text-sm"
                >
                  <option value="REFUND">Hoàn 100% cọc (Chuyển sang Chờ hoàn tiền)</option>
                  <option value="CREDIT">Bảo lưu 100% cọc trong 30 ngày</option>
                  <option value="FORFEIT">Không hoàn cọc (Ghi nhận Mất cọc)</option>
                </select>
              </div>
            )}

            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Ghi chú lý do chi tiết (VD: Sự cố thiết bị / Khách không nghe máy lúc 8h30)..."
              className="w-full p-3 rounded-xl border border-[#DDD8CC] text-sm"
            />
            <div className="flex justify-end gap-3">
              <button onClick={() => setCancellingBooking(null)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">Đóng</button>
              <button onClick={handleCancelBooking} className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer">Xác nhận xử lý</button>
            </div>
          </div>
        </div>
      )}

      {reviewingException && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setReviewingException(null)}>
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div>
              <h4 className="font-serif text-lg font-bold text-purple-800">Phê Duyệt Ngoại Lệ Bất Khả Kháng</h4>
              <p className="text-xs text-[#8C9488] mt-0.5">
                {reviewingException.customerName} · #{reviewingException.id.slice(0, 8).toUpperCase()} · Đã cọc {formatVND(reviewingException.paidAmount || reviewingException.depositAmount)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] text-xs text-[#4F564D] whitespace-pre-line max-h-36 overflow-y-auto">
              {reviewingException.clientNote || "Không có ghi chú đính kèm."}
            </div>
            <textarea
              rows={2}
              value={exceptionNote}
              onChange={(e) => setExceptionNote(e.target.value)}
              placeholder="Ghi chú phê duyệt của Quản trị viên (tùy chọn)..."
              className="w-full p-3 rounded-xl border border-[#DDD8CC] text-sm"
            />
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button onClick={() => setReviewingException(null)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-xs font-semibold cursor-pointer">Đóng</button>
              <button onClick={() => handleReviewException("REJECT")} className="px-4 py-2 rounded-full bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 text-xs font-semibold cursor-pointer">
                Từ chối (Mất cọc)
              </button>
              <button onClick={() => handleReviewException("APPROVE_CREDIT")} className="px-4 py-2 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer">
                Duyệt Bảo lưu 100% (30 ngày)
              </button>
              <button onClick={() => handleReviewException("APPROVE_REFUND")} className="px-4 py-2 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-xs font-semibold cursor-pointer">
                Duyệt Hoàn 100% tiền
              </button>
            </div>
          </div>
        </div>
      )}

      {refundingBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="refund-modal-title"
          onClick={closeRefundModal}
        >
          <form
            onSubmit={handleSubmitRefund}
            className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-[#DDD8CC]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8B9E7B]">Xử lý hoàn tiền cọc</p>
                <h4 id="refund-modal-title" className="font-serif text-xl font-bold text-[#1E231D] mt-0.5">
                  Hoàn tiền cho {refundingBooking.customerName}
                </h4>
                <p className="text-xs text-[#4F564D] mt-1">
                  Đơn #{refundingBooking.id.slice(0, 8).toUpperCase()} · {refundingBooking.serviceName}
                </p>
              </div>
              <div className="text-right shrink-0 bg-[#FAF9F5] border border-[#DDD8CC] rounded-2xl px-3.5 py-2">
                <span className="block text-[10px] uppercase tracking-wider text-[#4F564D] font-semibold">Số tiền hoàn</span>
                <span className="text-base font-bold text-[#E07A5F]">{formatVND(refundingBooking.refundAmount)}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#1E231D]">Chọn phương thức hoàn tiền:</p>

              {/* Phương thức 1: VNPay Refund Sandbox */}
              <button
                type="button"
                disabled={!refundingBooking.vnpayDepositTx || refundSubmitting}
                onClick={() => {
                  setRefundMethod("VNPAY");
                  setRefundError("");
                }}
                className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                  !refundingBooking.vnpayDepositTx
                    ? "bg-neutral-50 border-neutral-200 opacity-60 cursor-not-allowed"
                    : refundMethod === "VNPAY"
                    ? "bg-[#8B9E7B]/10 border-[#3E5C3B] ring-1 ring-[#3E5C3B] cursor-pointer"
                    : "bg-[#FAF9F5] border-[#DDD8CC] hover:border-[#8B9E7B] cursor-pointer"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-4 h-4 text-[#3E5C3B] shrink-0" />
                    <span className="text-sm font-semibold text-[#1E231D]">Hoàn tiền tự động qua VNPay Sandbox</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#3E5C3B]/10 text-[#3E5C3B]">
                    API v2.1.0
                  </span>
                </div>
                {refundingBooking.vnpayDepositTx ? (
                  <div className="mt-2 pl-6 text-xs text-[#4F564D] space-y-0.5">
                    <p>
                      Mã tham chiếu: <span className="font-mono font-medium text-[#1E231D]">{refundingBooking.vnpayDepositTx.txnRef}</span>
                    </p>
                    <p>
                      Mã GD VNPay: <span className="font-mono font-medium text-[#1E231D]">{refundingBooking.vnpayDepositTx.transactionNo || "—"}</span>
                      {refundingBooking.vnpayDepositTx.bankCode ? ` · Ngân hàng ${refundingBooking.vnpayDepositTx.bankCode}` : ""}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1.5 pl-6 text-xs text-[#4F564D]">
                    Đơn này không có giao dịch đặt cọc qua cổng VNPay (được duyệt cọc thủ công hoặc bằng tiền bảo lưu).
                  </p>
                )}
              </button>

              {/* Phương thức 2: Xác nhận chuyển khoản thủ công */}
              <button
                type="button"
                disabled={refundSubmitting}
                onClick={() => {
                  setRefundMethod("MANUAL");
                  setRefundError("");
                }}
                className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  refundMethod === "MANUAL"
                    ? "bg-[#E07A5F]/10 border-[#E07A5F] ring-1 ring-[#E07A5F]"
                    : "bg-[#FAF9F5] border-[#DDD8CC] hover:border-[#8B9E7B]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-[#E07A5F] shrink-0" />
                  <span className="text-sm font-semibold text-[#1E231D]">Xác nhận đã chuyển khoản thủ công</span>
                </div>
                <p className="mt-1 pl-6 text-xs text-[#4F564D]">
                  Dùng khi kế toán đã chuyển khoản hoàn tiền bên ngoài và cần cập nhật đối soát + thông báo cho khách.
                </p>
              </button>
            </div>

            {refundMethod === "MANUAL" && (
              <div className="space-y-1.5">
                <label htmlFor="refund-transfer-ref" className="block text-xs font-semibold text-[#1E231D]">
                  Mã giao dịch ngân hàng (tùy chọn)
                </label>
                <input
                  id="refund-transfer-ref"
                  type="text"
                  value={refundTransferRef}
                  onChange={(e) => setRefundTransferRef(e.target.value)}
                  placeholder="VD: FT261204123456"
                  maxLength={120}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] text-sm text-[#1E231D] focus:outline-none focus:border-[#3E5C3B]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="refund-note" className="block text-xs font-semibold text-[#1E231D]">
                Ghi chú hoàn tiền (tùy chọn)
              </label>
              <textarea
                id="refund-note"
                rows={2}
                value={refundNote}
                onChange={(e) => setRefundNote(e.target.value)}
                placeholder="VD: Hoàn 100% cọc do khách hủy trước 72 giờ..."
                maxLength={300}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] text-sm text-[#1E231D] focus:outline-none focus:border-[#3E5C3B]"
              />
            </div>

            {refundError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Không thể hoàn tất yêu cầu</p>
                  <p className="mt-0.5">{refundError}</p>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={refundSubmitting}
                onClick={closeRefundModal}
                className="px-4 py-2 rounded-full border border-[#DDD8CC] text-xs font-semibold text-[#4F564D] hover:bg-[#FAF9F5] cursor-pointer disabled:opacity-50"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={refundSubmitting}
                className={`px-5 py-2 rounded-full text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 ${
                  refundMethod === "VNPAY"
                    ? "bg-[#3E5C3B] hover:bg-[#2F462D]"
                    : "bg-[#E07A5F] hover:bg-[#C9664C]"
                }`}
              >
                {refundSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {refundMethod === "VNPAY"
                  ? refundSubmitting
                    ? "Đang gọi VNPay Refund..."
                    : "Gửi lệnh hoàn tiền VNPay"
                  : refundSubmitting
                  ? "Đang xác nhận..."
                  : "Xác nhận đã chuyển khoản"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showCreateModal && (
        <Suspense fallback={null}>
          <AdminCreateBookingModal
            photographers={photographers}
            onClose={() => setShowCreateModal(false)}
            onCreated={fetchData}
          />
        </Suspense>
      )}
    </div>
  );
}
