import { useEffect, useState, useCallback } from "react";
import axiosClient from "../../api/axiosClient";
import PaginationBar from "../../components/common/PaginationBar";
import {
  History,
  Search,
  RefreshCw,
  ShieldCheck,
  X,
  Clock,
  Filter,
} from "lucide-react";

const PAGE_SIZE = 20;

const ENTITY_TABS = [
  { value: "ALL", label: "Tất cả" },
  { value: "BOOKING", label: "Đơn đặt lịch & Thanh toán" },
  { value: "ALBUM", label: "Album & Duyệt ảnh" },
  { value: "REVIEW", label: "Đánh giá 5 sao" },
];

const ACTION_LABELS = {
  CREATE_BOOKING: { label: "Tạo đơn đặt lịch", cls: "bg-blue-50 text-blue-900 border-blue-200" },
  RESCHEDULE_BOOKING: { label: "Khách đổi lịch chụp", cls: "bg-indigo-50 text-indigo-900 border-indigo-200" },
  WEBHOOK_DEPOSIT: { label: "Webhook nhận cọc", cls: "bg-emerald-50 text-emerald-900 border-emerald-200" },
  CONFIRM_DEPOSIT: { label: "Duyệt cọc thủ công", cls: "bg-emerald-50 text-emerald-900 border-emerald-200" },
  CONFIRM_FULL_PAYMENT: { label: "Quyết toán 100%", cls: "bg-emerald-100 text-emerald-950 border-emerald-300" },
  UPDATE_BOOKING_STATUS: { label: "Đổi trạng thái đơn", cls: "bg-purple-50 text-purple-900 border-purple-200" },
  CHANGE_PHOTOGRAPHER: { label: "Đổi thợ ảnh", cls: "bg-amber-50 text-amber-900 border-amber-200" },
  PROVISION_PHOTOGRAPHER_ACCOUNT: { label: "Cấp tài khoản thợ ảnh", cls: "bg-sky-50 text-sky-900 border-sky-200" },
  CANCEL_BOOKING: { label: "Hủy lịch chụp", cls: "bg-rose-50 text-rose-900 border-rose-200" },
  SUBMIT_SELECTION: { label: "Khách chọn ảnh", cls: "bg-[#E5E8CE] text-[#263825] border-[#789575]/40" },
  UPDATE_ALBUM_STATUS: { label: "Đổi trạng thái album", cls: "bg-[#F4F6EC] text-[#263825] border-[#D9DFC8]" },
  REQUEST_REVISION: { label: "Yêu cầu sửa thêm", cls: "bg-amber-100 text-amber-950 border-amber-300" },
  APPROVE_ALBUM: { label: "Khách duyệt hài lòng", cls: "bg-emerald-50 text-emerald-900 border-emerald-200" },
  FINALIZE_ALBUM: { label: "Bàn giao album HQ", cls: "bg-[#263825] text-white border-[#263825]" },
  CREATE_REVIEW: { label: "Gửi đánh giá 5 sao", cls: "bg-amber-50 text-amber-900 border-amber-200" },
};

const ROLE_META = {
  ADMIN: { label: "Quản trị viên", cls: "bg-[#E5E8CE] text-[#263825]" },
  PHOTOGRAPHER: { label: "Nhiếp ảnh gia", cls: "bg-blue-50 text-blue-900" },
  CUSTOMER: { label: "Khách hàng", cls: "bg-amber-50 text-amber-900" },
  SYSTEM: { label: "Hệ thống", cls: "bg-[#F4F6EC] text-[#51614F]" },
};

function formatTimestamp(isoString) {
  const date = new Date(isoString);
  return {
    time: date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    day: date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }),
  };
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [entityFilter, setEntityFilter] = useState("ALL");
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get("/api/admin/audit-logs", {
        params: {
          page,
          limit: PAGE_SIZE,
          entityType: entityFilter !== "ALL" ? entityFilter : undefined,
          q: searchText.trim() || undefined,
        },
      });
      setLogs(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } catch (err) {
      console.error("Lỗi tải nhật ký hoạt động:", err);
    } finally {
      setLoading(false);
    }
  }, [page, entityFilter, searchText]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    setPage(1);
  }, [entityFilter, searchText]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-semibold tracking-wide mb-2">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Truy vết hệ thống &amp; tài chính
          </span>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#1C261B] tracking-tight"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Nhật Ký Hoạt Động
          </h1>
          <p className="text-sm text-[#51614F] mt-1">
            Ghi nhận toàn bộ thay đổi trạng thái đơn hàng, thanh toán và quy trình duyệt ảnh.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8] text-xs font-semibold">
            <span>Tổng bản ghi</span>
            <span className="px-2 py-0.5 rounded-md bg-white/80 text-[#1C261B] font-bold tabular-nums">
              {pagination.total}
            </span>
          </div>
          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#789575] bg-white text-[#263825] hover:bg-[#E5E8CE]/60 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#D9DFC8] shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#51614F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm theo tên người thực hiện, mã đơn, nội dung..."
              aria-label="Tìm kiếm nhật ký hoạt động"
              className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#D9DFC8] text-sm text-[#1C261B] placeholder:text-[#51614F]/80 bg-[#F7F8F3] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 transition-colors"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="w-9 h-9 rounded-lg text-[#51614F] hover:text-[#1C261B] hover:bg-[#E5E8CE]/60 flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Entity Filter Pills */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo loại đối tượng">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#51614F] mr-1">
            <Filter className="w-3.5 h-3.5 text-[#789575]" aria-hidden="true" />
            Đối tượng:
          </span>
          {ENTITY_TABS.map((tab) => {
            const isActive = entityFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setEntityFilter(tab.value)}
                aria-pressed={isActive}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
                  isActive
                    ? "bg-[#E5E8CE] text-[#263825] border-[#789575]/50 shadow-2xs"
                    : "bg-[#F7F8F3] text-[#51614F] border-[#D9DFC8] hover:bg-[#F4F6EC] hover:text-[#1C261B]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Audit Logs Surface */}
      <div className="bg-white rounded-2xl border border-[#D9DFC8] shadow-xs overflow-hidden">
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F6EC] border-b border-[#D9DFC8] text-xs font-semibold uppercase tracking-wide text-[#51614F]">
              <tr>
                <th className="py-3.5 px-5 whitespace-nowrap">Thời Gian</th>
                <th className="py-3.5 px-5 whitespace-nowrap">Người Thực Hiện</th>
                <th className="py-3.5 px-5 whitespace-nowrap">Hành Động</th>
                <th className="py-3.5 px-5 whitespace-nowrap">Mã Đối Tượng</th>
                <th className="py-3.5 px-5">Chi Tiết Nghiệp Vụ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9DFC8]/70">
              {loading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-5">
                      <div className="h-4 w-20 bg-[#F4F6EC] rounded" />
                      <div className="h-3 w-24 bg-[#F4F6EC] rounded mt-1.5" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-28 bg-[#E5E8CE]/60 rounded" />
                      <div className="h-4 w-20 bg-[#F4F6EC] rounded-full mt-1.5" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-6 w-32 bg-[#F4F6EC] rounded-full" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-5 w-28 bg-[#F4F6EC] rounded" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-full max-w-md bg-[#F4F6EC] rounded" />
                    </td>
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-14 px-6 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-[#F4F6EC] border border-[#D9DFC8] flex items-center justify-center mx-auto mb-3">
                      <History className="w-6 h-6 text-[#5F7B5C]" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-[#1C261B]">
                      Chưa có bản ghi nhật ký nào phù hợp
                    </p>
                    <p className="text-xs text-[#51614F] mt-1">
                      Thử thay đổi bộ lọc đối tượng hoặc từ khóa tìm kiếm.
                    </p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const cfg = ACTION_LABELS[log.action] || {
                    label: log.action,
                    cls: "bg-[#F4F6EC] text-[#1C261B] border-[#D9DFC8]",
                  };
                  const roleInfo = ROLE_META[log.actorRole] || ROLE_META.SYSTEM;
                  const ts = formatTimestamp(log.createdAt);

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-[#F4F6EC]/60 transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap align-top">
                        <p className="text-xs font-semibold text-[#1C261B] font-mono tabular-nums">
                          {ts.time}
                        </p>
                        <p className="text-[11px] text-[#51614F] font-mono tabular-nums mt-0.5">
                          {ts.day}
                        </p>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap align-top">
                        <p className="text-xs font-bold text-[#1C261B]">{log.actorName}</p>
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${roleInfo.cls}`}
                        >
                          {roleInfo.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${cfg.cls}`}
                        >
                          <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{cfg.label}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap align-top">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-[#F4F6EC] border border-[#D9DFC8] text-[11px] font-mono font-semibold text-[#263825]">
                          {log.entityType} #{String(log.entityId).slice(0, 8).toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#1C261B] leading-relaxed align-top">
                        {log.summary}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Timeline View */}
        <div className="md:hidden divide-y divide-[#D9DFC8]/70">
          {loading ? (
            Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="p-4 space-y-2.5 animate-pulse">
                <div className="flex justify-between">
                  <div className="h-5 w-28 bg-[#E5E8CE]/60 rounded-full" />
                  <div className="h-4 w-24 bg-[#F4F6EC] rounded" />
                </div>
                <div className="h-4 w-3/4 bg-[#F4F6EC] rounded" />
                <div className="h-3.5 w-1/2 bg-[#F4F6EC] rounded" />
              </div>
            ))
          ) : logs.length === 0 ? (
            <div className="py-12 px-5 text-center">
              <History className="w-7 h-7 mx-auto mb-2 text-[#5F7B5C]" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#1C261B]">
                Chưa có bản ghi nhật ký nào phù hợp.
              </p>
            </div>
          ) : (
            logs.map((log) => {
              const cfg = ACTION_LABELS[log.action] || {
                label: log.action,
                cls: "bg-[#F4F6EC] text-[#1C261B] border-[#D9DFC8]",
              };
              const roleInfo = ROLE_META[log.actorRole] || ROLE_META.SYSTEM;
              const ts = formatTimestamp(log.createdAt);

              return (
                <div key={log.id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${cfg.cls}`}
                    >
                      <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                      {cfg.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#51614F] font-mono tabular-nums">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {ts.time} · {ts.day}
                    </span>
                  </div>
                  <p className="text-xs text-[#1C261B] leading-relaxed">{log.summary}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#1C261B]">{log.actorName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${roleInfo.cls}`}>
                        {roleInfo.label}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-[#F4F6EC] border border-[#D9DFC8] text-[10px] font-mono font-semibold text-[#263825]">
                      {log.entityType} #{String(log.entityId).slice(0, 8).toUpperCase()}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <PaginationBar
          page={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          itemLabel="bản ghi nhật ký"
        />
      </div>
    </div>
  );
}
