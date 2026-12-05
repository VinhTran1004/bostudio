import { useEffect, useState, useCallback, useMemo, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { useToast } from "../../context/ToastContext";
import BookingCalendarView from "../../components/admin/BookingCalendarView";
import PaginationBar from "../../components/common/PaginationBar";
import {
  Calendar,
  Clock,
  ImageIcon,
  XCircle,
  UserCheck,
  BadgeCheck,
  List,
  CalendarDays,
  Plus,
  CreditCard,
  Building2,
  Loader2,
  AlertCircle,
  Search,
  RotateCcw,
  X,
  Filter,
} from "lucide-react";

const AdminCreateBookingModal = lazy(() => import("../../components/admin/AdminCreateBookingModal"));

const TABLE_PAGE_SIZE = 10;

const STATUS_MAP = {
  CHO_XAC_NHAN: { label: "Chờ xác nhận cọc", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  DA_COC: { label: "Đã cọc — Chờ ngày chụp", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  DANG_CHUP: { label: "Đang diễn ra ca chụp", cls: "bg-purple-50 text-purple-800 border-purple-200" },
  CHO_DUYET_ANH: { label: "Chờ khách duyệt ảnh", cls: "bg-[#FDF5F2] text-[#A84E34] border-[#E8C5B8]" },
  DANG_RETOUCH: { label: "Studio đang hậu kỳ", cls: "bg-[#E5E8CE] text-[#263825] border-[#789575]/45" },
  HOAN_THANH: { label: "Hoàn tất đơn", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  DA_HUY: { label: "Đã huỷ lịch", cls: "bg-neutral-100 text-neutral-700 border-neutral-200" },
};

const DEPOSIT_STATUS_MAP = {
  CHUA_COC: { label: "Chưa cọc", cls: "bg-neutral-50 text-neutral-700 border-neutral-200" },
  DA_COC: { label: "Đã nhận cọc", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  CHO_HOAN_TIEN: { label: "Chờ hoàn tiền", cls: "bg-amber-50 text-amber-900 border-amber-300" },
  DA_HOAN_TIEN: { label: "Đã hoàn tiền", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  BAO_LUU: { label: "Bảo lưu cọc", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  DA_SU_DUNG_BAO_LUU: { label: "Đã dùng cho đơn mới", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  HET_HAN_BAO_LUU: { label: "Hết hạn bảo lưu", cls: "bg-neutral-100 text-neutral-700 border-neutral-200" },
  MAT_COC: { label: "Mất cọc", cls: "bg-red-50 text-red-800 border-red-200" },
  DA_QUYET_TOAN: { label: "Đã quyết toán 100%", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
};

const SELECT_CLS =
  "min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] hover:border-[#789575] text-xs font-medium text-[#1C261B] transition-colors focus:outline-none focus:bg-white focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30 cursor-pointer";

export default function AdminBookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [photographers, setPhotographers] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [viewMode, setViewMode] = useState("calendar"); // "calendar" | "table"
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [photographerFilter, setPhotographerFilter] = useState("ALL");
  const [searchDate, setSearchDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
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
  }, [statusFilter, photographerFilter, searchDate, searchQuery]);

  // Hỗ trợ phím Escape cho các modal phụ
  useEffect(() => {
    if (!changingBooking && !cancellingBooking && !reviewingException) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setChangingBooking(null);
        setCancellingBooking(null);
        setReviewingException(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [changingBooking, cancellingBooking, reviewingException]);

  const pendingFinancialCount = useMemo(
    () =>
      bookings.filter(
        (b) => b.depositStatus === "CHO_HOAN_TIEN" || b.cancelReviewStatus === "CHO_DUYET_NGOAI_LE"
      ).length,
    [bookings]
  );

  const activeBookingsCount = useMemo(
    () => bookings.filter((b) => b.status !== "DA_HUY" && b.status !== "HOAN_THANH").length,
    [bookings]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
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
      if (q) {
        const hay = `${b.id || ""} ${b.customerName || ""} ${b.customerPhone || ""} ${b.customerEmail || ""} ${b.serviceName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, statusFilter, photographerFilter, searchDate, searchQuery]);

  const hasActiveFilters =
    statusFilter !== "ALL" || photographerFilter !== "ALL" || Boolean(searchDate) || Boolean(searchQuery.trim());

  const resetFilters = () => {
    setStatusFilter("ALL");
    setPhotographerFilter("ALL");
    setSearchDate("");
    setSearchQuery("");
  };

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
    if (!refundingBooking) return undefined;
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

  const renderRowActions = (b, isDeposited, canConfirmFullPay) => (
    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
      {b.status === "CHO_XAC_NHAN" && (
        <button
          type="button"
          onClick={() => handleConfirmDeposit(b.id)}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
        >
          Duyệt cọc
        </button>
      )}
      {b.status === "DA_COC" && (
        <button
          type="button"
          onClick={() => handleTransition(b.id, "DANG_CHUP")}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200 hover:bg-purple-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
        >
          Bắt đầu chụp
        </button>
      )}
      {b.status === "DANG_CHUP" && (
        <button
          type="button"
          onClick={() => handleTransition(b.id, "CHO_DUYET_ANH")}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold bg-[#FDF5F2] text-[#A84E34] border border-[#E8C5B8] hover:bg-[#FAECE6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
        >
          Chụp xong
        </button>
      )}
      {canConfirmFullPay && (
        <button
          type="button"
          onClick={() => handleConfirmFullPayment(b)}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
        >
          Quyết toán 100%
        </button>
      )}
      {b.cancelReviewStatus === "CHO_DUYET_NGOAI_LE" && (
        <button
          type="button"
          onClick={() => {
            setReviewingException(b);
            setExceptionNote("");
          }}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-300 hover:bg-purple-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
        >
          Duyệt ngoại lệ
        </button>
      )}
      {b.depositStatus === "CHO_HOAN_TIEN" && (
        <button
          type="button"
          onClick={() => openRefundModal(b)}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
        >
          Hoàn tiền cọc
        </button>
      )}
      {b.hasAlbum && b.albumId && (
        <Link
          to={`/admin/albums/${b.albumId}`}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold bg-[#E5E8CE]/75 text-[#263825] border border-[#789575]/40 hover:bg-[#E5E8CE] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
        >
          <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
          Album
        </Link>
      )}
      {b.status !== "HOAN_THANH" && b.status !== "DA_HUY" && (
        <button
          type="button"
          onClick={() => {
            setCancellingBooking(b);
            setAdminCancelType(b.status === "CHO_XAC_NHAN" ? "KHACH_HUY" : "LOI_STUDIO");
            setAdminCancelResolution("REFUND");
            setCancelReason("");
          }}
          className="min-w-[44px] min-h-[44px] rounded-xl text-[#51614F] hover:text-red-700 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
          title="Huỷ đơn / Đánh dấu No-show"
          aria-label={`Huỷ đơn của ${b.customerName}`}
        >
          <XCircle className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5F7B5C]">Vận Hành Lịch Chụp</p>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#1C261B] leading-tight"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Quản Lý Đơn Đặt Lịch
          </h1>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-semibold tabular-nums whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-[#789575]" aria-hidden="true" />
              {bookings.length} tổng đơn
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#D9DFC8] text-[#51614F] text-xs font-semibold tabular-nums whitespace-nowrap">
              {activeBookingsCount} đang vận hành
            </span>
            {pendingFinancialCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("PENDING_FINANCIAL");
                  setViewMode("table");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-semibold tabular-nums whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {pendingFinancialCount} chờ hoàn tiền / duyệt ngoại lệ
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-xl bg-[#263825] hover:bg-[#5F7B5C] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold shadow-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tạo đơn từ tư vấn / Tại quầy</span>
        </button>
      </div>

      {/* Unified Filter & View-Switcher Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-[#D9DFC8] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        {/* View Switcher */}
        <div
          role="tablist"
          aria-label="Chế độ hiển thị đơn đặt lịch"
          className="inline-flex items-center p-1 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "calendar"}
            onClick={() => setViewMode("calendar")}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
              viewMode === "calendar"
                ? "bg-[#E5E8CE] text-[#263825] border border-[#789575]/45 shadow-xs"
                : "text-[#51614F] hover:text-[#1C261B] border border-transparent"
            }`}
          >
            <CalendarDays className="w-4 h-4" aria-hidden="true" />
            <span>Lịch chụp</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "table"}
            onClick={() => setViewMode("table")}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
              viewMode === "table"
                ? "bg-[#E5E8CE] text-[#263825] border border-[#789575]/45 shadow-xs"
                : "text-[#51614F] hover:text-[#1C261B] border border-transparent"
            }`}
          >
            <List className="w-4 h-4" aria-hidden="true" />
            <span>Danh sách</span>
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1 lg:justify-end">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search
              className="w-4 h-4 text-[#51614F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã đơn, tên khách, SĐT..."
              aria-label="Tìm kiếm đơn đặt lịch"
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-xs font-medium text-[#1C261B] placeholder:text-[#51614F]/70 focus:outline-none focus:bg-white focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30 transition-colors"
            />
          </div>

          <select
            aria-label="Lọc theo trạng thái đơn"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={SELECT_CLS}
          >
            <option value="ALL">Tất cả trạng thái ({bookings.length})</option>
            <option value="PENDING_FINANCIAL">Chờ hoàn tiền / Duyệt ngoại lệ ({pendingFinancialCount})</option>
            {Object.entries(STATUS_MAP).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo nhiếp ảnh gia"
            value={photographerFilter}
            onChange={(e) => setPhotographerFilter(e.target.value)}
            className={SELECT_CLS}
          >
            <option value="ALL">Tất cả thợ chụp</option>
            {photographers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>

          {viewMode === "table" && (
            <input
              type="date"
              aria-label="Lọc theo ngày chụp"
              value={searchDate}
              onChange={(e) => setSearchDate(e.target.value)}
              className={SELECT_CLS}
            />
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-[#D9DFC8] bg-[#F4F6EC] hover:bg-[#E5E8CE] text-xs font-semibold text-[#263825] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đặt lại</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content: Calendar or Table */}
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
        <div className="bg-white rounded-2xl border border-[#D9DFC8] shadow-xs overflow-hidden">
          {paginatedRows.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#F4F6EC] border border-[#D9DFC8] text-[#789575] flex items-center justify-center mx-auto">
                <Filter className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#1C261B]">Không tìm thấy đơn đặt lịch phù hợp</h3>
              <p className="text-xs text-[#51614F] max-w-sm mx-auto">
                Hãy thử thay đổi bộ lọc trạng thái, nhiếp ảnh gia hoặc từ khóa tìm kiếm.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#E5E8CE] text-[#263825] text-xs font-semibold hover:bg-[#D9DFC8] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Xóa bộ lọc
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F4F6EC] border-b border-[#D9DFC8] text-[11px] font-bold uppercase tracking-wider text-[#51614F]">
                    <tr>
                      <th className="py-3.5 px-5">Mã đơn &amp; Khách hàng</th>
                      <th className="py-3.5 px-5">Gói &amp; Lịch chụp</th>
                      <th className="py-3.5 px-5">Thợ ảnh</th>
                      <th className="py-3.5 px-5">Chi phí &amp; Quyết toán</th>
                      <th className="py-3.5 px-5">Trạng thái lịch &amp; Cọc</th>
                      <th className="py-3.5 px-5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9DFC8]/75">
                    {paginatedRows.map((b) => {
                      const cfg = STATUS_MAP[b.status] || STATUS_MAP.CHO_XAC_NHAN;
                      const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status);
                      const paidAmount = Number(b.paidAmount ?? (b.isFullyPaid ? b.totalPrice : isDeposited ? b.depositAmount : 0));
                      const remainingAmount = Number(b.remainingAmount ?? Math.max(0, b.totalPrice - paidAmount));
                      const canConfirmFullPay = (!b.isFullyPaid || remainingAmount > 0) && isDeposited;
                      return (
                        <tr key={b.id} className="hover:bg-[#F7F8F3] transition-colors">
                          <td className="py-4 px-5 align-top">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-[#F4F6EC] border border-[#D9DFC8] text-[11px] font-mono font-semibold text-[#263825] tabular-nums mb-1">
                              #{b.id.slice(0, 8).toUpperCase()}
                            </span>
                            <p className="font-bold text-[#1C261B]">{b.customerName}</p>
                            <p className="text-xs text-[#51614F] mt-0.5">{b.customerPhone || b.customerEmail}</p>
                          </td>

                          <td className="py-4 px-5 align-top">
                            <p className="font-semibold text-[#1C261B]">{b.serviceName}</p>
                            {b.conceptName && (
                              <p className="text-xs font-medium text-[#5F7B5C] mt-0.5">{b.conceptName}</p>
                            )}
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#51614F] tabular-nums">
                              <span className="inline-flex items-center gap-1 font-semibold text-[#1C261B]">
                                <Calendar className="w-3.5 h-3.5 text-[#789575]" aria-hidden="true" />
                                {new Date(b.bookingDate).toLocaleDateString("vi-VN")}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-[#789575]" aria-hidden="true" />
                                {b.timeSlot}
                              </span>
                            </div>
                          </td>

                          <td className="py-4 px-5 align-top whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-[#1C261B]">{b.photographerName}</span>
                              {b.status !== "HOAN_THANH" && b.status !== "DA_HUY" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setChangingBooking(b);
                                    setNewPhotographerId(b.photographerId);
                                  }}
                                  className="min-w-[44px] min-h-[44px] rounded-xl text-[#51614F] hover:text-[#263825] hover:bg-[#E5E8CE]/70 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                                  title="Đổi thợ ảnh"
                                  aria-label={`Đổi thợ ảnh cho đơn của ${b.customerName}`}
                                >
                                  <UserCheck className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>

                          <td className="py-4 px-5 align-top whitespace-nowrap tabular-nums">
                            <p className="font-bold text-[#1C261B]">{formatVND(b.totalPrice)}</p>
                            <p className="text-xs text-[#51614F] mt-0.5">
                              {isDeposited ? `Đã thu: ${formatVND(paidAmount)}` : `Cọc (30%): ${formatVND(b.depositAmount)}`}
                            </p>
                            {b.isFullyPaid && remainingAmount === 0 ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 mt-1">
                                <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                Đã thanh toán 100%
                              </span>
                            ) : (
                              isDeposited && (
                                <span className="inline-block text-[11px] text-amber-800 font-semibold mt-1">
                                  Còn thiếu: {formatVND(remainingAmount)}
                                </span>
                              )
                            )}
                          </td>

                          <td className="py-4 px-5 align-top whitespace-nowrap">
                            <div className="flex flex-col items-start gap-1.5">
                              <span className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.cls}`}>
                                {cfg.label}
                              </span>
                              {b.cancelReviewStatus === "CHO_DUYET_NGOAI_LE" ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap bg-purple-50 text-purple-800 border-purple-200">
                                  Chờ duyệt ngoại lệ
                                </span>
                              ) : (
                                DEPOSIT_STATUS_MAP[b.depositStatus] && (
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${DEPOSIT_STATUS_MAP[b.depositStatus].cls}`}
                                  >
                                    {DEPOSIT_STATUS_MAP[b.depositStatus].label}
                                    {b.refundAmount > 0 && ` · ${formatVND(b.refundAmount)}`}
                                    {b.depositStatus === "BAO_LUU" && b.creditExpiresAt && ` (đến ${b.creditExpiresAt})`}
                                  </span>
                                )
                              )}
                            </div>
                          </td>

                          <td className="py-4 px-5 align-top text-right whitespace-nowrap">
                            {renderRowActions(b, isDeposited, canConfirmFullPay)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-[#D9DFC8]">
                {paginatedRows.map((b) => {
                  const cfg = STATUS_MAP[b.status] || STATUS_MAP.CHO_XAC_NHAN;
                  const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status);
                  const paidAmount = Number(b.paidAmount ?? (b.isFullyPaid ? b.totalPrice : isDeposited ? b.depositAmount : 0));
                  const remainingAmount = Number(b.remainingAmount ?? Math.max(0, b.totalPrice - paidAmount));
                  const canConfirmFullPay = (!b.isFullyPaid || remainingAmount > 0) && isDeposited;
                  return (
                    <div key={b.id} className="p-4 space-y-3 bg-white">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#F4F6EC] border border-[#D9DFC8] text-[11px] font-mono font-semibold text-[#263825] tabular-nums mb-1">
                            #{b.id.slice(0, 8).toUpperCase()}
                          </span>
                          <p className="font-bold text-[#1C261B]">{b.customerName}</p>
                          <p className="text-xs text-[#51614F]">{b.customerPhone || b.customerEmail}</p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-bold text-[#1C261B]">{formatVND(b.totalPrice)}</p>
                          <p className="text-[11px] text-[#51614F]">
                            {isDeposited ? `Đã thu: ${formatVND(paidAmount)}` : `Cọc: ${formatVND(b.depositAmount)}`}
                          </p>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F7F8F3] border border-[#D9DFC8] space-y-1.5 text-xs">
                        <p className="font-semibold text-[#1C261B]">
                          {b.serviceName}
                          {b.conceptName ? <span className="text-[#5F7B5C]"> · {b.conceptName}</span> : null}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-[#51614F] tabular-nums">
                          <span className="inline-flex items-center gap-1 font-medium text-[#1C261B]">
                            <Calendar className="w-3.5 h-3.5 text-[#789575]" aria-hidden="true" />
                            {new Date(b.bookingDate).toLocaleDateString("vi-VN")}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#789575]" aria-hidden="true" />
                            {b.timeSlot}
                          </span>
                          <span className="font-medium text-[#263825]">Thợ: {b.photographerName}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.cls}`}>
                          {cfg.label}
                        </span>
                        {b.cancelReviewStatus === "CHO_DUYET_NGOAI_LE" ? (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap bg-purple-50 text-purple-800 border-purple-200">
                            Chờ duyệt ngoại lệ
                          </span>
                        ) : (
                          DEPOSIT_STATUS_MAP[b.depositStatus] && (
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${DEPOSIT_STATUS_MAP[b.depositStatus].cls}`}
                            >
                              {DEPOSIT_STATUS_MAP[b.depositStatus].label}
                            </span>
                          )
                        )}
                      </div>

                      <div className="pt-1 flex justify-end">
                        {renderRowActions(b, isDeposited, canConfirmFullPay)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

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

      {/* Modal Đổi thợ ảnh */}
      {changingBooking && (
        <div
          className="fixed inset-0 z-50 bg-[#1C261B]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-photographer-modal-title"
          onClick={() => setChangingBooking(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full overflow-hidden border border-[#D9DFC8] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#F4F6EC] border-b border-[#D9DFC8] flex items-center justify-between gap-3">
              <div>
                <h4
                  id="change-photographer-modal-title"
                  className="text-lg font-bold text-[#1C261B]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Đổi thợ ảnh phụ trách
                </h4>
                <p className="text-xs text-[#51614F] mt-0.5">
                  {changingBooking.customerName} · #{changingBooking.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChangingBooking(null)}
                aria-label="Đóng hộp thoại đổi thợ ảnh"
                className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#E5E8CE] text-[#263825] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label htmlFor="select-new-photographer" className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                  Chọn nhiếp ảnh gia mới
                </label>
                <select
                  id="select-new-photographer"
                  value={newPhotographerId}
                  onChange={(e) => setNewPhotographerId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] focus:outline-none focus:bg-white focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30"
                >
                  {photographers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setChangingBooking(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#D9DFC8] text-xs font-semibold text-[#263825] hover:bg-[#F4F6EC] cursor-pointer"
                >
                  Huỷ
                </button>
                <button
                  type="button"
                  onClick={handleChangePhotographer}
                  className="min-h-[44px] px-5 rounded-xl bg-[#263825] hover:bg-[#5F7B5C] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Xác nhận
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Hủy đơn / No-show */}
      {cancellingBooking && (
        <div
          className="fixed inset-0 z-50 bg-[#1C261B]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-booking-modal-title"
          onClick={() => setCancellingBooking(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full overflow-hidden border border-[#D9DFC8] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-red-50/70 border-b border-red-200 flex items-center justify-between gap-3">
              <div>
                <h4
                  id="cancel-booking-modal-title"
                  className="text-lg font-bold text-red-800"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Xử Lý Hủy Đơn / No-show
                </h4>
                <p className="text-xs text-[#51614F] mt-0.5 tabular-nums">
                  {cancellingBooking.customerName} · #{cancellingBooking.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancellingBooking(null)}
                aria-label="Đóng hộp thoại hủy đơn"
                className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-red-100 text-red-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-1.5 text-xs">
                <label htmlFor="admin-cancel-type" className="block font-semibold text-[#1C261B]">
                  Phân loại nguyên nhân hủy:
                </label>
                <select
                  id="admin-cancel-type"
                  value={adminCancelType}
                  onChange={(e) => setAdminCancelType(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] focus:outline-none focus:bg-white focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30"
                >
                  <option value="LOI_STUDIO">Lỗi từ phía Studio (Ưu tiên hoàn 100% cọc)</option>
                  {cancellingBooking.status !== "CHO_XAC_NHAN" && (
                    <option value="NO_SHOW">Khách không đến chụp — No-show (Mất 100% cọc)</option>
                  )}
                  <option value="KHACH_HUY">Hủy hộ khách hàng</option>
                </select>
              </div>

              {adminCancelType === "KHACH_HUY" && cancellingBooking.status !== "CHO_XAC_NHAN" && (
                <div className="space-y-1.5 text-xs">
                  <label htmlFor="admin-cancel-resolution" className="block font-semibold text-[#1C261B]">
                    Phương án xử lý tiền cọc:
                  </label>
                  <select
                    id="admin-cancel-resolution"
                    value={adminCancelResolution}
                    onChange={(e) => setAdminCancelResolution(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] focus:outline-none focus:bg-white focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30"
                  >
                    <option value="REFUND">Hoàn 100% cọc (Chuyển sang Chờ hoàn tiền)</option>
                    <option value="CREDIT">Bảo lưu 100% cọc trong 30 ngày</option>
                    <option value="FORFEIT">Không hoàn cọc (Ghi nhận Mất cọc)</option>
                  </select>
                </div>
              )}

              <div className="space-y-1.5 text-xs">
                <label htmlFor="admin-cancel-reason" className="block font-semibold text-[#1C261B]">
                  Ghi chú lý do chi tiết
                </label>
                <textarea
                  id="admin-cancel-reason"
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="VD: Sự cố thiết bị / Khách không nghe máy lúc 8h30..."
                  className="w-full p-3 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] focus:outline-none focus:bg-white focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCancellingBooking(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#D9DFC8] text-xs font-semibold text-[#263825] hover:bg-[#F4F6EC] cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handleCancelBooking}
                  className="min-h-[44px] px-5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Xác nhận xử lý
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Phê duyệt ngoại lệ */}
      {reviewingException && (
        <div
          className="fixed inset-0 z-50 bg-[#1C261B]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exception-modal-title"
          onClick={() => setReviewingException(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full overflow-hidden border border-[#D9DFC8] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#F4F6EC] border-b border-[#D9DFC8] flex items-center justify-between gap-3">
              <div>
                <h4
                  id="exception-modal-title"
                  className="text-lg font-bold text-[#1C261B]"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Phê Duyệt Ngoại Lệ Bất Khả Kháng
                </h4>
                <p className="text-xs text-[#51614F] mt-0.5 tabular-nums">
                  {reviewingException.customerName} · #{reviewingException.id.slice(0, 8).toUpperCase()} · Đã cọc{" "}
                  {formatVND(reviewingException.paidAmount || reviewingException.depositAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewingException(null)}
                aria-label="Đóng hộp thoại phê duyệt ngoại lệ"
                className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#E5E8CE] text-[#263825] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#F7F8F3] border border-[#D9DFC8] text-xs text-[#1C261B] whitespace-pre-line max-h-36 overflow-y-auto">
                {reviewingException.clientNote || "Không có ghi chú đính kèm."}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="exception-admin-note" className="block text-xs font-semibold text-[#1C261B]">
                  Ghi chú phê duyệt của Quản trị viên (tùy chọn)
                </label>
                <textarea
                  id="exception-admin-note"
                  rows={2}
                  value={exceptionNote}
                  onChange={(e) => setExceptionNote(e.target.value)}
                  placeholder="Nhập ghi chú phản hồi cho khách hàng..."
                  className="w-full p-3 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] focus:outline-none focus:bg-white focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReviewingException(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#D9DFC8] text-xs font-semibold text-[#263825] hover:bg-[#F4F6EC] cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => handleReviewException("REJECT")}
                  className="min-h-[44px] px-4 rounded-xl bg-red-50 text-red-800 border border-red-200 hover:bg-red-100 text-xs font-semibold cursor-pointer"
                >
                  Từ chối (Mất cọc)
                </button>
                <button
                  type="button"
                  onClick={() => handleReviewException("APPROVE_CREDIT")}
                  className="min-h-[44px] px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Duyệt Bảo lưu 100% (30 ngày)
                </button>
                <button
                  type="button"
                  onClick={() => handleReviewException("APPROVE_REFUND")}
                  className="min-h-[44px] px-4 rounded-xl bg-[#263825] hover:bg-[#5F7B5C] text-white text-xs font-semibold cursor-pointer"
                >
                  Duyệt Hoàn 100% tiền
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Hoàn tiền cọc */}
      {refundingBooking && (
        <div
          className="fixed inset-0 z-50 bg-[#1C261B]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="refund-modal-title"
          onClick={closeRefundModal}
        >
          <form
            onSubmit={handleSubmitRefund}
            className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#D9DFC8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 bg-[#F4F6EC] border-b border-[#D9DFC8] flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F7B5C]">Xử lý hoàn tiền cọc</p>
                <h4
                  id="refund-modal-title"
                  className="text-xl font-bold text-[#1C261B] mt-0.5"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  Hoàn tiền cho {refundingBooking.customerName}
                </h4>
                <p className="text-xs text-[#51614F] mt-1 tabular-nums">
                  Đơn #{refundingBooking.id.slice(0, 8).toUpperCase()} · {refundingBooking.serviceName}
                </p>
              </div>
              <div className="text-right shrink-0 bg-[#E5E8CE] border border-[#789575]/40 rounded-2xl px-3.5 py-2">
                <span className="block text-[10px] uppercase tracking-wider text-[#51614F] font-semibold">
                  Số tiền hoàn
                </span>
                <span className="text-base font-bold text-[#263825] tabular-nums">
                  {formatVND(refundingBooking.refundAmount)}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#1C261B]">Chọn phương thức hoàn tiền:</p>

                {/* Phương thức 1: VNPay Refund Sandbox */}
                <button
                  type="button"
                  disabled={!refundingBooking.vnpayDepositTx || refundSubmitting}
                  onClick={() => {
                    setRefundMethod("VNPAY");
                    setRefundError("");
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
                    !refundingBooking.vnpayDepositTx
                      ? "bg-neutral-50 border-neutral-200 opacity-60 cursor-not-allowed"
                      : refundMethod === "VNPAY"
                      ? "bg-[#E5E8CE]/60 border-[#789575] ring-1 ring-[#789575] cursor-pointer"
                      : "bg-[#F7F8F3] border-[#D9DFC8] hover:border-[#789575] cursor-pointer"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="w-4 h-4 text-[#263825] shrink-0" aria-hidden="true" />
                      <span className="text-sm font-semibold text-[#1C261B]">Hoàn tiền tự động qua VNPay Sandbox</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white border border-[#D9DFC8] text-[#263825]">
                      API v2.1.0
                    </span>
                  </div>
                  {refundingBooking.vnpayDepositTx ? (
                    <div className="mt-2 pl-6 text-xs text-[#51614F] space-y-0.5">
                      <p>
                        Mã tham chiếu:{" "}
                        <span className="font-mono font-semibold text-[#1C261B]">
                          {refundingBooking.vnpayDepositTx.txnRef}
                        </span>
                      </p>
                      <p>
                        Mã GD VNPay:{" "}
                        <span className="font-mono font-semibold text-[#1C261B]">
                          {refundingBooking.vnpayDepositTx.transactionNo || "—"}
                        </span>
                        {refundingBooking.vnpayDepositTx.bankCode
                          ? ` · Ngân hàng ${refundingBooking.vnpayDepositTx.bankCode}`
                          : ""}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-1.5 pl-6 text-xs text-[#51614F]">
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
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
                    refundMethod === "MANUAL"
                      ? "bg-[#E5E8CE]/60 border-[#789575] ring-1 ring-[#789575]"
                      : "bg-[#F7F8F3] border-[#D9DFC8] hover:border-[#789575]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-[#263825] shrink-0" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#1C261B]">Xác nhận đã chuyển khoản thủ công</span>
                  </div>
                  <p className="mt-1 pl-6 text-xs text-[#51614F]">
                    Dùng khi kế toán đã chuyển khoản hoàn tiền bên ngoài và cần cập nhật đối soát + thông báo cho khách.
                  </p>
                </button>
              </div>

              {refundMethod === "MANUAL" && (
                <div className="space-y-1.5">
                  <label htmlFor="refund-transfer-ref" className="block text-xs font-semibold text-[#1C261B]">
                    Mã giao dịch ngân hàng (tùy chọn)
                  </label>
                  <input
                    id="refund-transfer-ref"
                    type="text"
                    value={refundTransferRef}
                    onChange={(e) => setRefundTransferRef(e.target.value)}
                    placeholder="VD: FT261204123456"
                    maxLength={120}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] focus:outline-none focus:bg-white focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="refund-note" className="block text-xs font-semibold text-[#1C261B]">
                  Ghi chú hoàn tiền (tùy chọn)
                </label>
                <textarea
                  id="refund-note"
                  rows={2}
                  value={refundNote}
                  onChange={(e) => setRefundNote(e.target.value)}
                  placeholder="VD: Hoàn 100% cọc do khách hủy trước 72 giờ..."
                  maxLength={300}
                  className="w-full p-3 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] focus:outline-none focus:bg-white focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/30"
                />
              </div>

              {refundError && (
                <div
                  role="alert"
                  className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Không thể hoàn tất yêu cầu</p>
                    <p className="mt-0.5">{refundError}</p>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#D9DFC8]">
                <button
                  type="button"
                  disabled={refundSubmitting}
                  onClick={closeRefundModal}
                  className="min-h-[44px] px-4 rounded-xl border border-[#D9DFC8] text-xs font-semibold text-[#263825] hover:bg-[#F4F6EC] cursor-pointer disabled:opacity-50"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={refundSubmitting}
                  className="min-h-[44px] px-5 rounded-xl bg-[#263825] hover:bg-[#5F7B5C] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {refundSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  {refundMethod === "VNPAY"
                    ? refundSubmitting
                      ? "Đang gọi VNPay Refund..."
                      : "Gửi lệnh hoàn tiền VNPay"
                    : refundSubmitting
                    ? "Đang xác nhận..."
                    : "Xác nhận đã chuyển khoản"}
                </button>
              </div>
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
