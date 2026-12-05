import { useEffect, useState, useCallback, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { useToast } from "../../context/ToastContext";
import { DollarSign, ClipboardList, Camera, Image as ImageIcon, Clock, ArrowRight, Calendar } from "lucide-react";

const DashboardCharts = lazy(() => import("../../components/admin/DashboardCharts"));

export default function AdminDashboardPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/admin/dashboard");
      setData(res.data?.data || null);
    } catch (err) {
      console.error("Lỗi tải dashboard:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleQuickDeposit = async (bookingId) => {
    try {
      await axiosClient.patch(`/api/admin/bookings/${bookingId}/confirm-deposit`);
      toast.success("Đã duyệt cọc thành công.");
      fetchStats();
    } catch (err) {
      toast.error(err?.response?.data?.error || "Duyệt cọc thất bại.");
    }
  };

  if (loading) return <div className="py-16 text-center text-[#8C9488]">Đang tải tổng quan studio...</div>;
  if (!data) return <div className="py-16 text-center text-red-600">Không thể tải dữ liệu Dashboard.</div>;

  const { kpis, financialSummary = {}, monthlyData, serviceData, photographerData, todayBookings, latestBookings } = data;

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Dashboard Quản Trị</p>
        <h1 className="text-3xl font-bold text-[#1E231D]"style={{ fontFamily: "'Playfair Display', serif" }}>
          Tổng Quan Hoạt Động Studio
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8C9488]">Doanh thu thực nhận</span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><DollarSign className="w-5 h-5" /></div>
          </div>
          <p className="text-2xl font-bold text-[#1E231D] tabular-nums">{formatVND(kpis.totalDepositReceived)}</p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8C9488]">Đơn cần xác nhận</span>
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center"><ClipboardList className="w-5 h-5" /></div>
          </div>
          <p className="text-2xl font-bold text-[#1E231D]">{kpis.pendingBookingsCount} <span className="text-sm font-normal text-[#8C9488]">đơn</span></p>
          <Link to="/admin/bookings"className="text-xs text-[#E07A5F] font-semibold mt-1.5 inline-flex items-center gap-1 hover:underline">
            Xem và duyệt cọc <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8C9488]">Lịch chụp sắp tới</span>
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center"><Camera className="w-5 h-5" /></div>
          </div>
          <p className="text-2xl font-bold text-[#1E231D]">{kpis.upcomingWeeklyCount} <span className="text-sm font-normal text-[#8C9488]">ca chụp</span></p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#8C9488]">Chờ khách duyệt ảnh</span>
            <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center"><ImageIcon className="w-5 h-5" /></div>
          </div>
          <p className="text-2xl font-bold text-[#1E231D]">{kpis.awaitingProofCount} <span className="text-sm font-normal text-[#8C9488]">album</span></p>
          <Link to="/admin/albums"className="text-xs text-[#3E5C3B] font-semibold mt-1.5 inline-flex items-center gap-1 hover:underline">
            Quản lý cổng duyệt ảnh <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Dải đối soát dòng tiền tách lớp (Hoàn tiền / Bảo lưu / Mất cọc / Ngoại lệ) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FAF9F5] rounded-2xl px-5 py-4 border border-[#DDD8CC] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">Cọc chờ hoàn tiền</p>
            <p className="text-lg font-bold text-[#1E231D] mt-0.5 tabular-nums">{formatVND(financialSummary.pendingRefundAmount || 0)}</p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
            {financialSummary.pendingRefundCount || 0} đơn
          </span>
        </div>
        <div className="bg-[#FAF9F5] rounded-2xl px-5 py-4 border border-[#DDD8CC] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-800">Cọc đang bảo lưu</p>
            <p className="text-lg font-bold text-[#1E231D] mt-0.5 tabular-nums">{formatVND(financialSummary.creditHoldAmount || 0)}</p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800">
            {financialSummary.creditHoldCount || 0} đơn
          </span>
        </div>
        <div className="bg-[#FAF9F5] rounded-2xl px-5 py-4 border border-[#DDD8CC] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3E5C3B]">Cọc giữ lại (Mất cọc)</p>
            <p className="text-lg font-bold text-[#1E231D] mt-0.5 tabular-nums">{formatVND(financialSummary.forfeitedDepositAmount || 0)}</p>
          </div>
          <span className="text-[11px] text-[#8C9488]">Đã cộng vào doanh thu</span>
        </div>
        <div className="bg-[#FAF9F5] rounded-2xl px-5 py-4 border border-[#DDD8CC] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-800">Ngoại lệ chờ duyệt</p>
            <p className="text-lg font-bold text-[#1E231D] mt-0.5">{financialSummary.pendingExceptionCount || 0} <span className="text-xs font-normal text-[#8C9488]">yêu cầu</span></p>
          </div>
          <Link to="/admin/bookings" className="text-xs font-semibold text-purple-700 hover:underline">
            Xử lý →
          </Link>
        </div>
      </div>

      <Suspense fallback={<div className="bg-white rounded-3xl p-8 border border-[#DDD8CC] text-center text-xs text-[#4F564D]">Đang tải biểu đồ thống kê...</div>}>
        <DashboardCharts monthlyData={monthlyData} serviceData={serviceData} photographerData={photographerData} />
      </Suspense>

      {/* Ca chụp hôm nay */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#DDD8CC]">
          <h2 className="text-xl font-bold text-[#1E231D] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#8B9E7B]" />Ca Chụp Hôm Nay
          </h2>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FAF9F5] border border-[#DDD8CC] text-[#3E5C3B]">
            {todayBookings.length} ca hôm nay
          </span>
        </div>
        {todayBookings.length === 0 ? (
          <div className="py-8 text-center text-[#8C9488] text-sm">Hôm nay studio không có ca chụp nào được lên lịch.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#DDD8CC] text-xs uppercase text-[#8C9488]">
                  <th className="pb-3">Khung Giờ</th>
                  <th className="pb-3">Khách Hàng</th>
                  <th className="pb-3">Gói Dịch Vụ</th>
                  <th className="pb-3">Thợ Phụ Trách</th>
                  <th className="pb-3 text-right">Trạng Thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDD8CC]/50">
                {todayBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3.5 font-semibold flex items-center gap-2"><Clock className="w-4 h-4 text-[#8B9E7B]" />{b.timeSlot}</td>
                    <td className="py-3.5"><p className="font-semibold">{b.customerName}</p><p className="text-xs text-[#8C9488]">{b.customerPhone || "Chưa có SĐT"}</p></td>
                    <td className="py-3.5">{b.serviceName}</td>
                    <td className="py-3.5">{b.photographerName}</td>
                    <td className="py-3.5 text-right"><span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#8B9E7B]/15 text-[#3E5C3B]">{b.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5 đơn mới nhất */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#DDD8CC]">
          <h2 className="text-xl font-bold text-[#1E231D]">5 Đơn Đặt Mới Nhất</h2>
          <Link to="/admin/bookings"className="text-xs text-[#8B9E7B] font-semibold hover:underline">Xem tất cả →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#DDD8CC] text-xs uppercase text-[#8C9488]">
                <th className="pb-3">Khách Hàng</th>
                <th className="pb-3">Gói Chụp</th>
                <th className="pb-3">Ngày &amp; Giờ</th>
                <th className="pb-3">Tiền Cọc</th>
                <th className="pb-3">Trạng Thái</th>
                <th className="pb-3 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD8CC]/50">
              {latestBookings.map((b) => (
                <tr key={b.id}>
                  <td className="py-3.5"><p className="font-semibold">{b.customerName}</p><p className="text-xs text-[#8C9488]">{b.customerPhone || b.customerEmail}</p></td>
                  <td className="py-3.5">{b.serviceName}</td>
                  <td className="py-3.5"><p className="font-medium">{new Date(b.bookingDate).toLocaleDateString("vi-VN")}</p><p className="text-xs text-[#8C9488]">{b.timeSlot}</p></td>
                  <td className="py-3.5 font-semibold text-[#E07A5F]">{formatVND(b.depositAmount)}</td>
                  <td className="py-3.5"><span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FAF9F5] border border-[#DDD8CC]">{b.status}</span></td>
                  <td className="py-3.5 text-right">
                    {b.status === "CHO_XAC_NHAN" ? (
                      <button
                        onClick={() =>handleQuickDeposit(b.id)}
                        className="px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Duyệt cọc
                      </button>
                    ) : (
                      <Link to="/admin/bookings"className="text-xs text-[#3E5C3B] hover:underline">Chi tiết</Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
