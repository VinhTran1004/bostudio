import { useEffect, useState, useCallback, lazy, Suspense, useMemo } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { formatVND, formatDate } from "../../utils/format";
import { useToast } from "../../context/ToastContext";
import {
  DollarSign,
  ClipboardList,
  Camera,
  Image as ImageIcon,
  Clock,
  ArrowRight,
  Calendar,
  RefreshCw,
  AlertTriangle,
  Wallet,
  ShieldAlert,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Users,
  Briefcase,
  TrendingUp,
  TrendingDown,
  Loader2,
} from "lucide-react";

const DashboardCharts = lazy(() => import("../../components/admin/DashboardCharts"));

const BOOKING_STATUS_META = {
  CHO_XAC_NHAN: {
    label: "Chờ xác nhận",
    badgeClass: "bg-[#FDF3EE] text-[#8C3D22] border-[#EED0C1]",
  },
  DA_COC: {
    label: "Đã cọc",
    badgeClass: "bg-[#E5E8CE] text-[#263825] border-[#C9D2B3]",
  },
  DANG_CHUP: {
    label: "Đang chụp",
    badgeClass: "bg-[#EAF2FA] text-[#1E4B7A] border-[#C6DCF2]",
  },
  CHO_DUYET_ANH: {
    label: "Chờ duyệt ảnh",
    badgeClass: "bg-[#F3EEFA] text-[#4E2F7A] border-[#D9CBEF]",
  },
  DANG_RETOUCH: {
    label: "Đang retouch",
    badgeClass: "bg-[#F4F6EC] text-[#263825] border-[#D9DFC8]",
  },
  HOAN_THANH: {
    label: "Hoàn thành",
    badgeClass: "bg-[#E6F2E8] text-[#1E4D2B] border-[#BDDCC3]",
  },
  DA_HUY: {
    label: "Đã hủy",
    badgeClass: "bg-[#FBECEC] text-[#8E2A2A] border-[#EFC7C7]",
  },
};

function getStatusMeta(status) {
  return (
    BOOKING_STATUS_META[status] || {
      label: status || "Không xác định",
      badgeClass: "bg-[#F4F6EC] text-[#51614F] border-[#D9DFC8]",
    }
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Đang tải tổng quan studio">
      {/* Header skeleton */}
      <div className="bg-white rounded-2xl p-6 border border-[#D9DFC8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2.5">
          <div className="h-3.5 w-36 rounded-full bg-[#E5E8CE]" />
          <div className="h-8 w-72 max-w-full rounded-lg bg-[#E5E8CE]/80" />
          <div className="h-4 w-56 rounded-md bg-[#F4F6EC]" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-11 w-28 rounded-xl bg-[#F4F6EC]" />
          <div className="h-11 w-40 rounded-xl bg-[#E5E8CE]" />
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-2xl p-5 border border-[#D9DFC8] space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-28 rounded bg-[#F4F6EC]" />
              <div className="w-11 h-11 rounded-xl bg-[#E5E8CE]/80" />
            </div>
            <div className="h-8 w-36 rounded-lg bg-[#E5E8CE]/70" />
            <div className="h-4 w-44 rounded bg-[#F4F6EC]" />
          </div>
        ))}
      </div>

      {/* 4 Financial strip cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-[#F4F6EC] rounded-2xl p-4 border border-[#D9DFC8] h-20" />
        ))}
      </div>

      {/* Charts skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-[#D9DFC8] h-80" />
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-[#D9DFC8] h-80" />
      </div>

      {/* Bento skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white rounded-2xl p-6 border border-[#D9DFC8] h-72" />
        <div className="lg:col-span-4 bg-white rounded-2xl p-6 border border-[#D9DFC8] h-72" />
      </div>
    </div>
  );
}

function ChartsFallbackSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse" aria-busy="true">
      <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-[#D9DFC8] h-80 flex flex-col justify-between">
        <div className="h-5 w-48 rounded bg-[#E5E8CE]/80" />
        <div className="h-56 w-full rounded-xl bg-[#F4F6EC]" />
      </div>
      <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-[#D9DFC8] h-80 flex flex-col justify-between">
        <div className="h-5 w-40 rounded bg-[#E5E8CE]/80" />
        <div className="h-56 w-full rounded-xl bg-[#F4F6EC]" />
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);

  const fetchStats = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    }
    try {
      const res = await axiosClient.get("/api/admin/dashboard");
      setData(res.data?.data || null);
    } catch (err) {
      console.error("Lỗi tải dashboard:", err);
      if (isManualRefresh) {
        toast.error("Không thể làm mới dữ liệu Dashboard.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchStats(false);
  }, [fetchStats]);

  const handleQuickDeposit = async (bookingId) => {
    if (confirmingId) return;
    setConfirmingId(bookingId);
    try {
      await axiosClient.patch(`/api/admin/bookings/${bookingId}/confirm-deposit`);
      toast.success("Đã duyệt cọc thành công.");
      await fetchStats(false);
    } catch (err) {
      toast.error(err?.response?.data?.error || "Duyệt cọc thất bại.");
    } finally {
      setConfirmingId(null);
    }
  };

  const todayFormatted = useMemo(() => {
    try {
      return new Intl.DateTimeFormat("vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(new Date());
    } catch {
      return new Date().toLocaleDateString("vi-VN");
    }
  }, []);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!data) {
    return (
      <div className="bg-white rounded-2xl border border-[#D9DFC8] p-10 text-center max-w-lg mx-auto my-10">
        <div className="w-12 h-12 rounded-2xl bg-[#FBECEC] text-[#8E2A2A] flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-bold text-[#1C261B]">Không thể tải dữ liệu Dashboard</h2>
        <p className="text-sm text-[#51614F] mt-1.5">
          Kết nối tới máy chủ bị gián đoạn hoặc phiên làm việc đã hết hạn. Vui lòng thử lại.
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            fetchStats(false);
          }}
          className="mt-5 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#5F7B5C] hover:bg-[#4D664A] text-white text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Tải lại dữ liệu
        </button>
      </div>
    );
  }

  const {
    kpis = {},
    financialSummary = {},
    monthlyData = [],
    serviceData = [],
    photographerData = [],
    todayBookings = [],
    latestBookings = [],
  } = data;

  // Tính biến động doanh thu tháng hiện tại so với tháng liền trước
  const currentMonthEntry = monthlyData[monthlyData.length - 1];
  const prevMonthEntry = monthlyData[monthlyData.length - 2];
  const currentMonthRev = Number(currentMonthEntry?.revenue || 0);
  const prevMonthRev = Number(prevMonthEntry?.revenue || 0);
  let revenueTrendText = "Tổng hợp doanh thu thực nhận toàn hệ thống";
  let revenueTrendDirection = "neutral";

  if (prevMonthRev > 0) {
    const pctChange = Math.round(((currentMonthRev - prevMonthRev) / prevMonthRev) * 100);
    revenueTrendDirection = pctChange >= 0 ? "up" : "down";
    revenueTrendText = `${pctChange >= 0 ? "+" : ""}${pctChange}% so với ${prevMonthEntry?.month || "tháng trước"}`;
  } else if (currentMonthRev > 0) {
    revenueTrendDirection = "up";
    revenueTrendText = `${currentMonthEntry?.month || "Tháng này"}: ${formatVND(currentMonthRev)}`;
  }

  const attentionItems = [
    {
      key: "pending",
      count: Number(kpis.pendingBookingsCount || 0),
      title: "Đơn chờ xác nhận cọc",
      desc: "Cần đối chiếu chuyển khoản để giữ lịch chụp",
      to: "/admin/bookings",
      actionLabel: "Duyệt ngay",
      urgent: true,
    },
    {
      key: "exception",
      count: Number(financialSummary.pendingExceptionCount || 0),
      title: "Yêu cầu ngoại lệ hủy/đổi lịch",
      desc: "Khách hàng đang chờ phê duyệt chính sách",
      to: "/admin/bookings",
      actionLabel: "Xử lý",
      urgent: true,
    },
    {
      key: "refund",
      count: Number(financialSummary.pendingRefundCount || 0),
      title: "Khoản cọc chờ hoàn tiền",
      desc: `Tổng giá trị ${formatVND(financialSummary.pendingRefundAmount || 0)}`,
      to: "/admin/bookings",
      actionLabel: "Đối soát",
      urgent: false,
    },
    {
      key: "proof",
      count: Number(kpis.awaitingProofCount || 0),
      title: "Album chờ khách duyệt ảnh",
      desc: "Theo dõi tiến độ chọn ảnh để bàn giao đúng hẹn",
      to: "/admin/albums",
      actionLabel: "Mở cổng ảnh",
      urgent: false,
    },
  ];

  const activeAlertsCount = attentionItems.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Executive Header */}
      <header className="bg-white rounded-2xl p-5 sm:p-6 border border-[#D9DFC8] shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E5E8CE] text-[#263825]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Trung tâm điều hành
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#F4F6EC] text-[#51614F] border border-[#D9DFC8] capitalize">
              <Calendar className="w-3.5 h-3.5 text-[#5F7B5C]" aria-hidden="true" />
              {todayFormatted}
            </span>
          </div>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#1C261B] tracking-tight"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Tổng Quan Hoạt Động Studio
          </h1>
          <p className="text-sm text-[#51614F]">
            Theo dõi doanh thu thực nhận, lịch chụp trong ngày và tiến độ hậu kỳ 6 tháng gần nhất.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => fetchStats(true)}
            disabled={refreshing}
            aria-label="Làm mới số liệu dashboard"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#F4F6EC] hover:bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {refreshing ? "Đang cập nhật..." : "Làm mới"}
          </button>

          <Link
            to="/admin/bookings"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#5F7B5C] hover:bg-[#4D664A] text-white text-sm font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
          >
            Quản lý đặt lịch
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* 4 Scannable KPI Stat Cards */}
      <section aria-label="Chỉ số hiệu suất chính" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Doanh thu thực nhận */}
        <article className="bg-white rounded-2xl p-5 border border-[#D9DFC8] shadow-xs flex flex-col justify-between hover:border-[#789575] transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#51614F]">
                Doanh thu thực nhận
              </p>
              <p className="text-2xl font-bold text-[#1C261B] mt-2 tabular-nums tracking-tight">
                {formatVND(kpis.totalDepositReceived)}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#EEF1E4] flex items-center gap-1.5 text-xs">
            {revenueTrendDirection === "up" && (
              <TrendingUp className="w-3.5 h-3.5 text-[#3D633A] shrink-0" aria-hidden="true" />
            )}
            {revenueTrendDirection === "down" && (
              <TrendingDown className="w-3.5 h-3.5 text-[#9A4326] shrink-0" aria-hidden="true" />
            )}
            <span
              className={
                revenueTrendDirection === "up"
                  ? "font-semibold text-[#263825]"
                  : revenueTrendDirection === "down"
                  ? "font-semibold text-[#9A4326]"
                  : "text-[#51614F]"
              }
            >
              {revenueTrendText}
            </span>
          </div>
        </article>

        {/* KPI 2: Đơn cần xác nhận */}
        <article className="bg-white rounded-2xl p-5 border border-[#D9DFC8] shadow-xs flex flex-col justify-between hover:border-[#789575] transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#51614F]">
                Đơn cần xác nhận
              </p>
              <p className="text-2xl font-bold text-[#1C261B] mt-2 tabular-nums">
                {kpis.pendingBookingsCount || 0}{" "}
                <span className="text-sm font-medium text-[#51614F]">đơn</span>
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#EEF1E4] flex items-center justify-between gap-2">
            <span className="text-xs text-[#51614F]">
              {Number(kpis.pendingBookingsCount || 0) > 0
                ? "Ưu tiên duyệt cọc sớm"
                : "Không có đơn tồn đọng"}
            </span>
            <Link
              to="/admin/bookings"
              className="text-xs font-semibold text-[#9A4326] hover:text-[#7A321A] inline-flex items-center gap-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] rounded"
            >
              Duyệt cọc
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* KPI 3: Lịch chụp sắp tới */}
        <article className="bg-white rounded-2xl p-5 border border-[#D9DFC8] shadow-xs flex flex-col justify-between hover:border-[#789575] transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#51614F]">
                Lịch chụp sắp tới
              </p>
              <p className="text-2xl font-bold text-[#1C261B] mt-2 tabular-nums">
                {kpis.upcomingWeeklyCount || 0}{" "}
                <span className="text-sm font-medium text-[#51614F]">ca chụp</span>
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#EEF1E4] flex items-center justify-between gap-2 text-xs">
            <span className="text-[#51614F]">
              Hôm nay có{" "}
              <strong className="text-[#263825] tabular-nums">{todayBookings.length} ca</strong>
            </span>
            <Link
              to="/admin/bookings"
              className="font-semibold text-[#263825] hover:text-[#5F7B5C] inline-flex items-center gap-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] rounded"
            >
              Xem lịch
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* KPI 4: Chờ khách duyệt ảnh */}
        <article className="bg-white rounded-2xl p-5 border border-[#D9DFC8] shadow-xs flex flex-col justify-between hover:border-[#789575] transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#51614F]">
                Chờ khách duyệt ảnh
              </p>
              <p className="text-2xl font-bold text-[#1C261B] mt-2 tabular-nums">
                {kpis.awaitingProofCount || 0}{" "}
                <span className="text-sm font-medium text-[#51614F]">album</span>
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#EEF1E4] flex items-center justify-between gap-2 text-xs">
            <span className="text-[#51614F]">Cổng duyệt ảnh trực tuyến</span>
            <Link
              to="/admin/albums"
              className="font-semibold text-[#263825] hover:text-[#5F7B5C] inline-flex items-center gap-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] rounded"
            >
              Quản lý album
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </section>

      {/* Dải đối soát dòng tiền tách lớp (Hoàn tiền / Bảo lưu / Mất cọc / Ngoại lệ) */}
      <section aria-label="Đối soát dòng tiền và ngoại lệ" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#F4F6EC] rounded-2xl px-5 py-4 border border-[#D9DFC8] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8C3D22] flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Cọc chờ hoàn tiền
            </p>
            <p className="text-lg font-bold text-[#1C261B] mt-1 tabular-nums">
              {formatVND(financialSummary.pendingRefundAmount || 0)}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#FDF3EE] text-[#8C3D22] border border-[#EED0C1] shrink-0 tabular-nums">
            {financialSummary.pendingRefundCount || 0} đơn
          </span>
        </div>

        <div className="bg-[#F4F6EC] rounded-2xl px-5 py-4 border border-[#D9DFC8] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1E4B7A] flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Cọc đang bảo lưu
            </p>
            <p className="text-lg font-bold text-[#1C261B] mt-1 tabular-nums">
              {formatVND(financialSummary.creditHoldAmount || 0)}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#EAF2FA] text-[#1E4B7A] border border-[#C6DCF2] shrink-0 tabular-nums">
            {financialSummary.creditHoldCount || 0} đơn
          </span>
        </div>

        <div className="bg-[#F4F6EC] rounded-2xl px-5 py-4 border border-[#D9DFC8] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#263825] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#5F7B5C]" aria-hidden="true" />
              Cọc giữ lại (Mất cọc)
            </p>
            <p className="text-lg font-bold text-[#1C261B] mt-1 tabular-nums">
              {formatVND(financialSummary.forfeitedDepositAmount || 0)}
            </p>
          </div>
          <span className="text-xs font-medium text-[#51614F] text-right shrink-0">
            Đã tính doanh thu
          </span>
        </div>

        <div className="bg-[#F4F6EC] rounded-2xl px-5 py-4 border border-[#D9DFC8] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4E2F7A] flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Ngoại lệ chờ duyệt
            </p>
            <p className="text-lg font-bold text-[#1C261B] mt-1 tabular-nums">
              {financialSummary.pendingExceptionCount || 0}{" "}
              <span className="text-xs font-medium text-[#51614F]">yêu cầu</span>
            </p>
          </div>
          <Link
            to="/admin/bookings"
            className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#263825] bg-[#E5E8CE] hover:bg-[#D6DCBA] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
          >
            Xử lý →
          </Link>
        </div>
      </section>

      {/* Biểu đồ thống kê */}
      <Suspense fallback={<ChartsFallbackSkeleton />}>
        <DashboardCharts
          monthlyData={monthlyData}
          serviceData={serviceData}
          photographerData={photographerData}
        />
      </Suspense>

      {/* Bento Grid: Ca chụp hôm nay + Cảnh báo & Hành động nhanh */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Ca chụp hôm nay */}
        <section
          aria-label="Ca chụp hôm nay"
          className="lg:col-span-8 bg-white rounded-2xl p-6 border border-[#D9DFC8] shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E6EBD8]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#1C261B]">Ca Chụp Hôm Nay</h2>
                <p className="text-xs text-[#51614F]">
                  Lịch làm việc đã xác nhận tại studio trong ngày
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E5E8CE] text-[#263825] tabular-nums">
              {todayBookings.length} ca hôm nay
            </span>
          </div>

          {todayBookings.length === 0 ? (
            <div className="py-10 px-4 rounded-xl bg-[#F4F6EC] border border-dashed border-[#D9DFC8] text-center">
              <Calendar className="w-8 h-8 text-[#789575] mx-auto mb-2.5" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#1C261B]">
                Hôm nay chưa có ca chụp nào được lên lịch
              </p>
              <p className="text-xs text-[#51614F] mt-1">
                Kiểm tra các đơn chờ xác nhận hoặc lịch chụp tuần tới trong mục Đặt lịch.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-left text-sm min-w-[540px]">
                <thead>
                  <tr className="border-b border-[#E6EBD8] text-xs font-semibold uppercase tracking-wider text-[#51614F]">
                    <th scope="col" className="pb-3 pr-3">Khung Giờ</th>
                    <th scope="col" className="pb-3 pr-3">Khách Hàng</th>
                    <th scope="col" className="pb-3 pr-3">Gói Dịch Vụ</th>
                    <th scope="col" className="pb-3 pr-3">Thợ Phụ Trách</th>
                    <th scope="col" className="pb-3 text-right">Trạng Thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1E4]">
                  {todayBookings.map((b) => {
                    const statusMeta = getStatusMeta(b.status);
                    return (
                      <tr key={b.id} className="hover:bg-[#F7F8F3] transition-colors">
                        <td className="py-3.5 pr-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E5E8CE] text-[#263825] text-xs font-bold tabular-nums">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {b.timeSlot}
                          </span>
                        </td>
                        <td className="py-3.5 pr-3">
                          <p className="font-semibold text-[#1C261B]">{b.customerName}</p>
                          <p className="text-xs text-[#51614F] tabular-nums">
                            {b.customerPhone || "Chưa có SĐT"}
                          </p>
                        </td>
                        <td className="py-3.5 pr-3 text-[#1C261B]">{b.serviceName}</td>
                        <td className="py-3.5 pr-3 text-[#51614F] font-medium">
                          {b.photographerName}
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right: Cảnh báo vận hành & Hành động nhanh */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Cảnh báo cần xử lý */}
          <div className="bg-white rounded-2xl p-6 border border-[#D9DFC8] shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-bold text-[#1C261B]">Cần Chú Ý Hôm Nay</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                  activeAlertsCount > 0
                    ? "bg-[#FDF3EE] text-[#8C3D22] border border-[#EED0C1]"
                    : "bg-[#E5E8CE] text-[#263825]"
                }`}
              >
                {activeAlertsCount} mục
              </span>
            </div>

            <div className="space-y-2.5">
              {attentionItems.map((item) => (
                <Link
                  key={item.key}
                  to={item.to}
                  className="group flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F8F3] hover:bg-[#E5E8CE]/60 border border-[#E6EBD8] hover:border-[#789575] transition-colors min-h-[56px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C261B] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#51614F] truncate mt-0.5">{item.desc}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`min-w-[28px] h-7 px-2 rounded-full text-xs font-bold inline-flex items-center justify-center tabular-nums ${
                        item.count > 0 && item.urgent
                          ? "bg-[#C87A5B] text-white"
                          : item.count > 0
                          ? "bg-[#E5E8CE] text-[#263825]"
                          : "bg-white text-[#51614F] border border-[#D9DFC8]"
                      }`}
                    >
                      {item.count}
                    </span>
                    <ArrowRight
                      className="w-4 h-4 text-[#51614F] group-hover:text-[#263825] transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Hành động nhanh */}
          <div className="bg-white rounded-2xl p-6 border border-[#D9DFC8] shadow-xs">
            <h2 className="text-base font-bold text-[#1C261B] mb-3.5">Lối Tắt Điều Hành</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/admin/bookings"
                className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F4F6EC] hover:bg-[#E5E8CE] border border-[#D9DFC8] text-xs font-semibold text-[#263825] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <ClipboardList className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
                <span>Đơn đặt lịch</span>
              </Link>
              <Link
                to="/admin/albums"
                className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F4F6EC] hover:bg-[#E5E8CE] border border-[#D9DFC8] text-xs font-semibold text-[#263825] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <ImageIcon className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
                <span>Cổng duyệt ảnh</span>
              </Link>
              <Link
                to="/admin/services"
                className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F4F6EC] hover:bg-[#E5E8CE] border border-[#D9DFC8] text-xs font-semibold text-[#263825] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <Briefcase className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
                <span>Gói dịch vụ</span>
              </Link>
              <Link
                to="/admin/photographers"
                className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F4F6EC] hover:bg-[#E5E8CE] border border-[#D9DFC8] text-xs font-semibold text-[#263825] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <Users className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
                <span>Nhiếp ảnh gia</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* 5 đơn mới nhất */}
      <section
        aria-label="5 đơn đặt mới nhất"
        className="bg-white rounded-2xl p-6 border border-[#D9DFC8] shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E6EBD8]">
          <div>
            <h2 className="text-lg font-bold text-[#1C261B]">5 Đơn Đặt Mới Nhất</h2>
            <p className="text-xs text-[#51614F] mt-0.5">
              Cập nhật theo thời gian tạo mới nhất — có thể duyệt cọc trực tiếp
            </p>
          </div>
          <Link
            to="/admin/bookings"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#F4F6EC] hover:bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8] text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
          >
            Xem tất cả đơn
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {latestBookings.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#51614F] bg-[#F4F6EC] rounded-xl border border-dashed border-[#D9DFC8]">
            Chưa có đơn đặt lịch nào trong hệ thống.
          </div>
        ) : (
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full text-left text-sm min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E6EBD8] text-xs font-semibold uppercase tracking-wider text-[#51614F]">
                  <th scope="col" className="pb-3 pr-3">Khách Hàng</th>
                  <th scope="col" className="pb-3 pr-3">Gói Chụp</th>
                  <th scope="col" className="pb-3 pr-3">Ngày &amp; Giờ</th>
                  <th scope="col" className="pb-3 pr-3">Tiền Cọc</th>
                  <th scope="col" className="pb-3 pr-3">Trạng Thái</th>
                  <th scope="col" className="pb-3 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1E4]">
                {latestBookings.map((b) => {
                  const statusMeta = getStatusMeta(b.status);
                  const isConfirming = confirmingId === b.id;

                  return (
                    <tr key={b.id} className="hover:bg-[#F7F8F3] transition-colors">
                      <td className="py-3.5 pr-3">
                        <p className="font-semibold text-[#1C261B]">{b.customerName}</p>
                        <p className="text-xs text-[#51614F] tabular-nums">
                          {b.customerPhone || b.customerEmail}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="text-[#1C261B] font-medium">{b.serviceName}</p>
                        {b.photographerName && (
                          <p className="text-xs text-[#51614F]">Thợ: {b.photographerName}</p>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 whitespace-nowrap">
                        <p className="font-medium text-[#1C261B] tabular-nums">
                          {formatDate(b.bookingDate)}
                        </p>
                        <p className="text-xs text-[#51614F] tabular-nums">{b.timeSlot}</p>
                      </td>
                      <td className="py-3.5 pr-3 font-bold text-[#9A4326] tabular-nums whitespace-nowrap">
                        {formatVND(b.depositAmount)}
                      </td>
                      <td className="py-3.5 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        {b.status === "CHO_XAC_NHAN" ? (
                          <button
                            type="button"
                            onClick={() => handleQuickDeposit(b.id)}
                            disabled={isConfirming || Boolean(confirmingId)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#5F7B5C] hover:bg-[#4D664A] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
                          >
                            {isConfirming ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                Đang duyệt...
                              </>
                            ) : (
                              "Duyệt cọc"
                            )}
                          </button>
                        ) : (
                          <Link
                            to="/admin/bookings"
                            className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#263825] hover:bg-[#E5E8CE] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                          >
                            Chi tiết
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
