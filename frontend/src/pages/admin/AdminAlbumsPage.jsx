import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import PaginationBar from "../../components/common/PaginationBar";
import { Image as ImageIcon, CheckCircle2, Clock, AlertCircle } from "lucide-react";

const PAGE_SIZE = 9;

export default function AdminAlbumsPage() {
  const [albums, setAlbums] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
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

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Cổng Duyệt Ảnh Trực Tuyến</p>
        <h1 className="text-3xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
          Quản Lý Album Ảnh
        </h1>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[#8C9488]">Đang tải danh sách album...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {albums.map((a) => (
              <Link
                key={a.id}
                to={`/admin/albums/${a.id}`}
                className="bg-white rounded-3xl overflow-hidden border border-[#DDD8CC] shadow-sm hover:shadow-lg transition-all flex flex-col"
              >
                <div className="h-44 bg-[#FAF9F5] relative flex items-center justify-center overflow-hidden">
                  {a.coverUrl ? (
                    <img src={a.coverUrl} alt={a.title} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <ImageIcon className="w-10 h-10 text-[#B8CABA]" />
                  )}
                  {a.customerApproved && a.status !== "HOAN_THANH" && (
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold shadow">
                      Khách đã duyệt hài lòng
                    </span>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#1E231D] line-clamp-1">{a.title}</h3>
                    <p className="text-xs text-[#8C9488] mt-1">
                      Khách: {a.customerName} · {a.serviceName}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#DDD8CC] text-xs">
                    <span className="font-semibold text-[#4F564D]">
                      {a.photosCount} ảnh ({a.selectedCount} đã chọn)
                    </span>
                    {a.status === "HOAN_THANH" ? (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Hoàn thành
                      </span>
                    ) : a.status === "DANG_RETOUCH" ? (
                      <span className="text-[#3E5C3B] font-semibold flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Đang hậu kỳ
                      </span>
                    ) : (
                      <span className="text-[#E07A5F] font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Chờ duyệt
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <div className="bg-white rounded-3xl border border-[#DDD8CC] overflow-hidden shadow-sm">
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
