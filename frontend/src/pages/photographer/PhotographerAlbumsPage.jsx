import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { Image as ImageIcon, AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";

const ALBUM_STATUS = {
  CHO_KHACH_DUYET: { label: "Chờ khách chọn ảnh", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  DANG_RETOUCH: { label: "Đang hậu kỳ / Nghiệm thu", cls: "bg-[#8B9E7B]/20 text-[#3E5C3B] border-[#8B9E7B]/40" },
  HOAN_THANH: { label: "Đã bàn giao", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

export default function PhotographerAlbumsPage() {
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosClient
      .get("/api/photographer/albums")
      .then((res) => setAlbums(res.data?.data || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Hậu Kỳ &amp; Duyệt Ảnh</p>
        <h1 className="text-3xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
          Bộ Ảnh Của Tôi ({albums.length})
        </h1>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#8C9488]">Đang tải danh sách bộ ảnh...</div>
      ) : albums.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-[#DDD8CC] text-center text-sm text-[#4F564D]">
          Hiện chưa có bộ ảnh nào được phân công cho bạn.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {albums.map((a) => {
            const cfg = ALBUM_STATUS[a.status] || ALBUM_STATUS.CHO_KHACH_DUYET;
            return (
              <Link
                key={a.id}
                to={`/photographer/albums/${a.id}`}
                className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#8B9E7B]">{a.serviceName}</p>
                    <h3 className="font-serif text-lg font-bold text-[#1E231D] truncate">{a.title}</h3>
                    <p className="text-xs text-[#4F564D] mt-0.5">
                      Khách: <strong>{a.customerName}</strong> · {new Date(a.bookingDate).toLocaleDateString("vi-VN")}
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border whitespace-nowrap ${cfg.cls}`}>
                    {cfg.label}
                  </span>
                </div>

                {a.revisionPhotos > 0 && (
                  <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Khách yêu cầu sửa lại {a.revisionPhotos} ảnh</span>
                  </div>
                )}

                {a.customerApproved && a.status !== "HOAN_THANH" && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Khách đã duyệt hài lòng — Chờ Admin bàn giao</span>
                  </div>
                )}

                <div className="pt-3 border-t border-[#DDD8CC] grid grid-cols-3 gap-2 text-center text-xs mt-auto">
                  <div className="p-2 rounded-xl bg-[#FAF9F5]">
                    <div className="font-bold text-[#1E231D] flex items-center justify-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5 text-[#8B9E7B]" />
                      {a.totalPhotos}
                    </div>
                    <div className="text-[10px] text-[#8C9488]">Tổng ảnh</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#FAF9F5]">
                    <div className="font-bold text-[#E07A5F]">{a.selectedPhotos}</div>
                    <div className="text-[10px] text-[#8C9488]">Khách chọn</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#FAF9F5]">
                    <div className="font-bold text-[#3E5C3B] flex items-center justify-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      {a.retouchedPhotos}
                    </div>
                    <div className="text-[10px] text-[#8C9488]">Đã chỉnh sửa</div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
