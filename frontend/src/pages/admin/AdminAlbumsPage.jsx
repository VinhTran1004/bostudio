import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import PaginationBar from "../../components/common/PaginationBar";
import {
  Image as ImageIcon,
  CheckCircle2,
  Clock,
  AlertCircle,
  User,
  Sparkles,
  ArrowUpRight,
  FolderOpen,
} from "lucide-react";

const PAGE_SIZE = 9;

const STATUS_META = {
  HOAN_THANH: {
    label: "Hoàn thành",
    pillCls: "bg-emerald-100 text-emerald-900 border-emerald-200",
    barCls: "bg-emerald-600",
    Icon: CheckCircle2,
  },
  DANG_RETOUCH: {
    label: "Đang hậu kỳ",
    pillCls: "bg-[#E5E8CE] text-[#263825] border-[#789575]/40",
    barCls: "bg-[#789575]",
    Icon: Clock,
  },
  CHO_KHACH_DUYET: {
    label: "Chờ duyệt",
    pillCls: "bg-amber-100 text-amber-900 border-amber-200",
    barCls: "bg-amber-500",
    Icon: AlertCircle,
  },
};

export default function AdminAlbumsPage() {
  const [albums, setAlbums] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    axiosClient
      .get("/api/admin/albums", { params: { page, limit: PAGE_SIZE } })
      .then((res) => {
        setAlbums(res.data?.data || []);
        if (res.data?.pagination) setPagination(res.data.pagination);
      })
      .finally(() => setLoading(false));
  }, [page]);

  const completedOnPage = albums.filter((a) => a.status === "HOAN_THANH").length;
  const retouchOnPage = albums.filter((a) => a.status === "DANG_RETOUCH").length;
  const pendingOnPage = albums.filter(
    (a) => a.status !== "HOAN_THANH" && a.status !== "DANG_RETOUCH"
  ).length;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-semibold tracking-wide mb-2">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Cổng duyệt ảnh trực tuyến
          </span>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#1C261B] tracking-tight"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Quản Lý Album Ảnh
          </h1>
          <p className="text-sm text-[#51614F] mt-1">
            Theo dõi tiến độ chọn ảnh, hậu kỳ và bàn giao bộ ảnh chất lượng cao cho khách hàng.
          </p>
        </div>

        {/* Summary Metric Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8] text-xs font-semibold">
            <span>Tổng album</span>
            <span className="px-2 py-0.5 rounded-md bg-white/80 text-[#1C261B] font-bold tabular-nums">
              {pagination.total}
            </span>
          </div>
          {!loading && albums.length > 0 && (
            <>
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#D9DFC8] text-xs font-medium text-[#51614F]">
                <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                Chờ duyệt: <strong className="text-[#1C261B] tabular-nums">{pendingOnPage}</strong>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#D9DFC8] text-xs font-medium text-[#51614F]">
                <span className="w-2 h-2 rounded-full bg-[#789575]" aria-hidden="true" />
                Hậu kỳ: <strong className="text-[#1C261B] tabular-nums">{retouchOnPage}</strong>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#D9DFC8] text-xs font-medium text-[#51614F]">
                <span className="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true" />
                Hoàn thành: <strong className="text-[#1C261B] tabular-nums">{completedOnPage}</strong>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-label="Đang tải danh sách album">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl overflow-hidden border border-[#D9DFC8] animate-pulse"
            >
              <div className="h-48 bg-[#F4F6EC]" />
              <div className="p-5 space-y-3">
                <div className="h-5 bg-[#E5E8CE]/70 rounded-lg w-3/4" />
                <div className="h-3.5 bg-[#F4F6EC] rounded-lg w-1/2" />
                <div className="pt-3 border-t border-[#D9DFC8] space-y-2">
                  <div className="h-2 bg-[#F4F6EC] rounded-full w-full" />
                  <div className="flex justify-between">
                    <div className="h-3.5 bg-[#F4F6EC] rounded w-24" />
                    <div className="h-3.5 bg-[#E5E8CE]/70 rounded w-20" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : albums.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#D9DFC8] py-16 px-6 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#F4F6EC] border border-[#D9DFC8] flex items-center justify-center mx-auto mb-4">
            <FolderOpen className="w-7 h-7 text-[#5F7B5C]" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[#1C261B]">Chưa có album ảnh nào</h2>
          <p className="text-sm text-[#51614F] mt-1 max-w-md mx-auto">
            Các album sẽ tự động được khởi tạo khi có đơn đặt lịch chụp mới trong hệ thống.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {albums.map((a) => {
              const statusCfg = STATUS_META[a.status] || STATUS_META.CHO_KHACH_DUYET;
              const StatusIcon = statusCfg.Icon;
              const totalPhotos = Number(a.photosCount || 0);
              const selectedPhotos = Number(a.selectedCount || 0);
              const progressPct =
                a.status === "HOAN_THANH"
                  ? 100
                  : totalPhotos > 0
                  ? Math.min(100, Math.round((selectedPhotos / totalPhotos) * 100))
                  : 0;

              return (
                <Link
                  key={a.id}
                  to={`/admin/albums/${a.id}`}
                  className="group bg-white rounded-2xl overflow-hidden border border-[#D9DFC8] hover:border-[#789575] shadow-xs hover:shadow-md transition-all duration-200 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
                >
                  {/* Cover */}
                  <div className="h-48 bg-[#F4F6EC] relative flex items-center justify-center overflow-hidden">
                    {a.coverUrl ? (
                      <img
                        src={a.coverUrl}
                        alt={a.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-[#51614F]">
                        <div className="w-12 h-12 rounded-2xl bg-[#E5E8CE] flex items-center justify-center">
                          <ImageIcon className="w-6 h-6 text-[#263825]" aria-hidden="true" />
                        </div>
                        <span className="text-xs font-medium">Chưa có ảnh bìa</span>
                      </div>
                    )}

                    {/* Top badges */}
                    <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-2">
                      <div>
                        {a.customerApproved && a.status !== "HOAN_THANH" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-700 text-white text-[11px] font-semibold shadow-sm">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Khách đã duyệt hài lòng
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border shadow-xs backdrop-blur-xs ${statusCfg.pillCls}`}
                      >
                        <StatusIcon className="w-3 h-3" aria-hidden="true" />
                        {statusCfg.label}
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-base text-[#1C261B] group-hover:text-[#263825] line-clamp-1 leading-snug">
                          {a.title}
                        </h3>
                        <ArrowUpRight
                          className="w-4 h-4 text-[#51614F] group-hover:text-[#263825] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-xs text-[#51614F] flex items-center gap-1.5 line-clamp-1">
                        <User className="w-3.5 h-3.5 text-[#789575] shrink-0" aria-hidden="true" />
                        <span className="font-medium text-[#1C261B]">{a.customerName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{a.serviceName}</span>
                      </p>
                    </div>

                    {/* Progress & Photo Stats */}
                    <div className="pt-3 border-t border-[#D9DFC8] space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#1C261B] tabular-nums">
                          {totalPhotos} ảnh gốc
                        </span>
                        <span className="font-semibold text-[#51614F] tabular-nums">
                          {selectedPhotos} đã chọn
                          {totalPhotos > 0 ? ` (${Math.round((selectedPhotos / totalPhotos) * 100)}%)` : ""}
                        </span>
                      </div>
                      <div
                        className="h-2 w-full rounded-full bg-[#F4F6EC] overflow-hidden"
                        role="progressbar"
                        aria-valuenow={progressPct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`Tiến độ chọn ảnh album ${a.title}`}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${statusCfg.barCls}`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="bg-white rounded-2xl border border-[#D9DFC8] overflow-hidden shadow-xs">
            <PaginationBar
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="album"
            />
          </div>
        </div>
      )}
    </div>
  );
}
