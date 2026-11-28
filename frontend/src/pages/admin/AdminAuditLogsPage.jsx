import { useEffect, useState, useCallback } from "react";
import axiosClient from "../../api/axiosClient";
import PaginationBar from "../../components/common/PaginationBar";
import { History, Search, RefreshCw, ShieldCheck } from "lucide-react";

const PAGE_SIZE = 20;

const ACTION_LABELS = {
  CREATE_BOOKING: { label: "Tạo đơn đặt lịch", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  RESCHEDULE_BOOKING: { label: "Khách đổi lịch chụp", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  WEBHOOK_DEPOSIT: { label: "Webhook nhận cọc", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  CONFIRM_DEPOSIT: { label: "Duyệt cọc thủ công", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  CONFIRM_FULL_PAYMENT: { label: "Quyết toán 100%", cls: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  UPDATE_BOOKING_STATUS: { label: "Đổi trạng thái đơn", cls: "bg-purple-50 text-purple-700 border-purple-200" },
  CHANGE_PHOTOGRAPHER: { label: "Đổi thợ ảnh", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  PROVISION_PHOTOGRAPHER_ACCOUNT: { label: "Cấp tài khoản thợ ảnh", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  CANCEL_BOOKING: { label: "Hủy lịch chụp", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  SUBMIT_SELECTION: { label: "Khách chọn ảnh", cls: "bg-[#8B9E7B]/20 text-[#3E5C3B] border-[#8B9E7B]/40" },
  UPDATE_ALBUM_STATUS: { label: "Đổi trạng thái album", cls: "bg-[#8B9E7B]/15 text-[#3E5C3B] border-[#8B9E7B]/35" },
  REQUEST_REVISION: { label: "Yêu cầu sửa thêm", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  APPROVE_ALBUM: { label: "Khách duyệt hài lòng", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  FINALIZE_ALBUM: { label: "Bàn giao album HQ", cls: "bg-[#3E5C3B] text-white border-[#3E5C3B]" },
  CREATE_REVIEW: { label: "Gửi đánh giá 5 sao", cls: "bg-amber-50 text-amber-700 border-amber-200" },
};

const ROLE_BADGE = {
  ADMIN: "bg-[#3E5C3B]/15 text-[#3E5C3B]",
  PHOTOGRAPHER: "bg-blue-50 text-blue-700",
  CUSTOMER: "bg-[#E07A5F]/15 text-[#E07A5F]",
  SYSTEM: "bg-neutral-200 text-neutral-700",
};

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [entityFilter, setEntityFilter] = useState("ALL");
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">
            Truy Vết Hệ Thống &amp; Tài Chính
          </p>
          <h1 className="text-3xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Nhật Ký Hoạt Động
          </h1>
        </div>
        <button
          type="button"
          onClick={fetchLogs}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Làm mới</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl p-5 border border-[#DDD8CC] shadow-sm flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#8C9488] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm theo tên người thực hiện, mã đơn, nội dung..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] focus:outline-none focus:border-[#8B9E7B]"
          />
        </div>
        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5]"
        >
          <option value="ALL">Tất cả đối tượng</option>
          <option value="BOOKING">Đơn đặt lịch &amp; Thanh toán</option>
          <option value="ALBUM">Album &amp; Duyệt ảnh</option>
          <option value="REVIEW">Đánh giá 5 sao</option>
        </select>
      </div>

      <div className="bg-white rounded-3xl border border-[#DDD8CC] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF9F5] border-b border-[#DDD8CC] text-xs font-semibold uppercase text-[#8C9488]">
              <tr>
                <th className="py-4 px-5 whitespace-nowrap">Thời Gian</th>
                <th className="py-4 px-5 whitespace-nowrap">Người Thực Hiện</th>
                <th className="py-4 px-5 whitespace-nowrap">Hành Động</th>
                <th className="py-4 px-5 whitespace-nowrap">Mã Đối Tượng</th>
                <th className="py-4 px-5">Chi Tiết Nghiệp Vụ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD8CC]/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-xs text-[#8C9488]">
                    Đang tải nhật ký hoạt động...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-xs text-[#8C9488]">
                    <History className="w-6 h-6 mx-auto mb-2 text-[#8B9E7B]" />
                    Chưa có bản ghi nhật ký nào phù hợp.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const cfg = ACTION_LABELS[log.action] || {
                    label: log.action,
                    cls: "bg-neutral-100 text-neutral-700 border-neutral-200",
                  };
                  const roleCls = ROLE_BADGE[log.actorRole] || ROLE_BADGE.SYSTEM;
                  return (
                    <tr key={log.id} className="hover:bg-[#FAF9F5]">
                      <td className="py-3.5 px-5 whitespace-nowrap text-xs text-[#4F564D] font-mono">
                        {new Date(log.createdAt).toLocaleString("vi-VN")}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="text-xs font-bold text-[#1E231D]">{log.actorName}</p>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${roleCls}`}>
                          {log.actorRole}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${cfg.cls}`}>
                          <ShieldCheck className="w-3 h-3" />
                          <span>{cfg.label}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-xs font-mono text-[#8C9488]">
                        {log.entityType} #{String(log.entityId).slice(0, 8).toUpperCase()}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#1E231D] leading-relaxed">
                        {log.summary}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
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
