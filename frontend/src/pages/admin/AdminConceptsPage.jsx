import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { Plus, Pencil, Trash2, Upload, X, Loader2, MapPin, Eye, ExternalLink, Search, RotateCcw } from "lucide-react";

const LOCATION_OPTIONS = [
  "Tại Bơ Studio",
  "Ngoại cảnh",
  "Bơ Studio & Ngoại cảnh",
];

export default function AdminConceptsPage() {
  const [concepts, setConcepts] = useState([]);
  const [services, setServices] = useState([]);
  const [selectedServiceFilter, setSelectedServiceFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("ALL");
  const [extraPriceFilter, setExtraPriceFilter] = useState("ALL");
  const [viewing, setViewing] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [serviceId, setServiceId] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState("Tại Bơ Studio");
  const [description, setDescription] = useState("");
  const [extraPrice, setExtraPrice] = useState(0);
  const [imageUrl, setImageUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileRef = useRef(null);

  const fetchData = useCallback(async () => {
    const [cRes, sRes] = await Promise.all([
      axiosClient.get("/api/concepts"),
      axiosClient.get("/api/services"),
    ]);
    setConcepts(cRes.data?.data || []);
    setServices(sRes.data?.data || []);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!viewing) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setViewing(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewing]);

  const openCreate = () => {
    setEditing(null);
    setServiceId(services[0]?.id || "");
    setName("");
    setLocation("Tại Bơ Studio");
    setDescription("");
    setExtraPrice(0);
    setImageUrl("");
    setIsOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setServiceId(c.serviceId);
    setName(c.name);
    setLocation(c.location || "Tại Bơ Studio");
    setDescription(c.description);
    setExtraPrice(c.extraPrice);
    setImageUrl(c.imageUrl);
    setIsOpen(true);
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await axiosClient.post("/api/upload", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setImageUrl(res.data.url);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = { serviceId, name, location, description, extraPrice: Number(extraPrice), imageUrl };
      if (editing) {
        await axiosClient.put(`/api/admin/concepts/${editing.id}`, payload);
      } else {
        await axiosClient.post("/api/admin/concepts", payload);
      }
      setIsOpen(false);
      fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || "Thao tác thất bại.");
    }
  };

  const handleDelete = async (c) => {
    if (!confirm(`Xác nhận xóa concept "${c.name}"?`)) return;
    try {
      await axiosClient.delete(`/api/admin/concepts/${c.id}`);
      fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || "Không thể xóa concept.");
    }
  };

  const hasActiveFilter =
    selectedServiceFilter !== "ALL" ||
    searchQuery.trim() !== "" ||
    locationFilter !== "ALL" ||
    extraPriceFilter !== "ALL";

  const resetFilters = () => {
    setSelectedServiceFilter("ALL");
    setSearchQuery("");
    setLocationFilter("ALL");
    setExtraPriceFilter("ALL");
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return concepts.filter((c) => {
      if (selectedServiceFilter !== "ALL" && c.serviceId !== selectedServiceFilter) return false;
      if (locationFilter !== "ALL" && (c.location || "") !== locationFilter) return false;
      if (extraPriceFilter === "FREE" && Number(c.extraPrice || 0) > 0) return false;
      if (extraPriceFilter === "PAID" && Number(c.extraPrice || 0) <= 0) return false;
      if (q) {
        const hay = `${c.name || ""} ${c.description || ""} ${c.location || ""} ${c.serviceName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [concepts, selectedServiceFilter, locationFilter, extraPriceFilter, searchQuery]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Quản Lý Concept</p>
          <h1 className="text-3xl font-bold text-[#1E231D]"style={{ fontFamily: "'Playfair Display', serif" }}>
            Danh Sách Concept
          </h1>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E07A5F] text-white text-sm font-semibold cursor-pointer">
          <Plus className="w-4 h-4" />Thêm concept mới
        </button>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-[#DDD8CC] flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#8C9488] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên concept, mô tả, gói chụp..."
            aria-label="Tìm kiếm concept"
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] text-[#1E231D] focus:outline-none focus:border-[#3E5C3B]"
          />
        </div>
        <select
          value={selectedServiceFilter}
          onChange={(e) => setSelectedServiceFilter(e.target.value)}
          aria-label="Lọc theo gói dịch vụ cha"
          className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] text-[#1E231D]"
        >
          <option value="ALL">Tất cả gói dịch vụ ({concepts.length})</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          aria-label="Lọc theo địa điểm chụp"
          className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] text-[#1E231D]"
        >
          <option value="ALL">Tất cả địa điểm</option>
          {LOCATION_OPTIONS.map((loc) => (
            <option key={loc} value={loc}>{loc}</option>
          ))}
        </select>
        <select
          value={extraPriceFilter}
          onChange={(e) => setExtraPriceFilter(e.target.value)}
          aria-label="Lọc theo phụ thu"
          className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] text-[#1E231D]"
        >
          <option value="ALL">Tất cả phụ thu</option>
          <option value="FREE">Miễn phí phụ thu</option>
          <option value="PAID">Có phụ thu</option>
        </select>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD8CC] text-xs font-semibold text-[#4F564D] hover:bg-[#FAF9F5] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Xóa lọc
          </button>
        )}
        <span className="text-xs text-[#4F564D] ml-auto">
          Hiển thị <strong className="text-[#1E231D]">{filtered.length}</strong> / {concepts.length} concept
        </span>
      </div>

      <div className="bg-white rounded-3xl border border-[#DDD8CC] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF9F5] border-b border-[#DDD8CC] text-xs uppercase text-[#8C9488] whitespace-nowrap">
              <tr>
                <th className="py-4 px-6">Ảnh Mẫu</th>
                <th className="py-4 px-6">Tên Concept</th>
                <th className="py-4 px-6">Địa Điểm Chụp</th>
                <th className="py-4 px-6">Gói Dịch Vụ Cha</th>
                <th className="py-4 px-6">Phụ Thu</th>
                <th className="py-4 px-6 text-right">Hành Động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD8CC]/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-6 text-center text-sm text-[#4F564D]">
                    Không tìm thấy concept nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF9F5]">
                  <td className="py-4 px-6">
                    <img src={c.imageUrl} alt={c.name} className="w-14 h-18 rounded-xl object-cover border flex-shrink-0" />
                  </td>
                  <td className="py-4 px-6 min-w-[200px]">
                    <p className="font-bold text-[#1E231D]">{c.name}</p>
                    <p className="text-xs text-[#8C9488] line-clamp-1">{c.description}</p>
                  </td>
                  <td className="py-4 px-6 text-xs font-medium text-[#4F564D] whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <MapPin className="w-3.5 h-3.5 text-[#8B9E7B] flex-shrink-0" />
                      {c.location}
                    </span>
                  </td>
                  <td className="py-4 px-6 whitespace-nowrap">
                    <span className="inline-block whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold bg-[#8B9E7B]/15 text-[#3E5C3B] border border-[#8B9E7B]/30">
                      {c.serviceName}
                    </span>
                  </td>
                  <td className="py-4 px-6 font-semibold text-[#E07A5F] whitespace-nowrap">
                    {c.extraPrice >0 ? `+${formatVND(c.extraPrice)}` : "Miễn phí"}
                  </td>
                  <td className="py-4 px-6 text-right whitespace-nowrap">
                    <div className="inline-flex gap-2">
                      <button
                        onClick={() => setViewing(c)}
                        title="Xem chi tiết"
                        aria-label={`Xem chi tiết concept ${c.name}`}
                        className="p-2 rounded-xl border border-[#DDD8CC] text-[#3E5C3B] hover:border-[#8B9E7B] hover:bg-[#8B9E7B]/10 cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEdit(c)}
                        title="Chỉnh sửa"
                        aria-label={`Chỉnh sửa concept ${c.name}`}
                        className="p-2 rounded-xl border border-[#DDD8CC] hover:border-[#8B9E7B] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(c)}
                        title="Xóa"
                        aria-label={`Xóa concept ${c.name}`}
                        className="p-2 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {viewing && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="concept-detail-modal-title"
          onClick={() => setViewing(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl border border-[#DDD8CC]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-64 bg-[#FAF9F5] border-b border-[#DDD8CC]">
              {viewing.imageUrl ? (
                <img src={viewing.imageUrl} alt={viewing.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#8B9E7B] text-sm">
                  Chưa có ảnh mẫu
                </div>
              )}
              <button
                type="button"
                onClick={() => setViewing(null)}
                aria-label="Đóng hộp thoại chi tiết"
                className="absolute top-3.5 right-3.5 p-2 rounded-full bg-white/90 text-[#1E231D] hover:bg-white shadow cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="absolute bottom-3.5 left-4 px-3 py-1 rounded-full bg-white/95 text-[#E07A5F] text-sm font-bold shadow-sm">
                {viewing.extraPrice > 0 ? `Phụ thu +${formatVND(viewing.extraPrice)}` : "Miễn phí phụ thu"}
              </span>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8B9E7B]">Chi Tiết Concept Chụp</p>
                <h3 id="concept-detail-modal-title" className="font-serif text-2xl font-bold text-[#1E231D] mt-0.5">
                  {viewing.name}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                  <span className="px-3 py-1 rounded-full font-semibold bg-[#8B9E7B]/15 text-[#3E5C3B] border border-[#8B9E7B]/30">
                    {viewing.serviceName}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF9F5] border border-[#DDD8CC] text-[#4F564D]">
                    <MapPin className="w-3.5 h-3.5 text-[#8B9E7B]" />
                    {viewing.location}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] text-sm text-[#4F564D] leading-relaxed whitespace-pre-line max-h-44 overflow-y-auto">
                {viewing.description || "Chưa có mô tả chi tiết cho concept này."}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DDD8CC]">
                <a
                  href={`/dich-vu/${viewing.serviceSlug || viewing.serviceId}/concept/${viewing.slug || viewing.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-[#3E5C3B] bg-[#8B9E7B]/15 hover:bg-[#8B9E7B]/25 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Xem trên trang khách
                </a>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewing;
                      setViewing(null);
                      openEdit(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DDD8CC] text-xs font-semibold text-[#1E231D] hover:bg-[#FAF9F5] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Chỉnh sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewing(null)}
                    className="px-4 py-2 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-xs font-semibold cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-[#DDD8CC]">
              <h3 className="font-serif text-xl font-bold">{editing ? "Sửa Concept" : "Thêm Concept Mới"}</h3>
              <button onClick={() =>setIsOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <select value={serviceId} onChange={(e) =>setServiceId(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm">
                {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input type="text"required value={name} onChange={(e) =>setName(e.target.value)} placeholder="Tên concept *"className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm" />
              {/* LỖ HỔNG #9: Chọn địa điểm chuẩn ảnh hưởng trực tiếp công suất phòng & đệm di chuyển ngoại cảnh */}
              <div>
                <label className="block text-[11px] font-semibold text-[#4F564D] mb-1">Địa điểm chụp (tính công suất phòng &amp; đệm ngoại cảnh)</label>
                <select value={location} onChange={(e) =>setLocation(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm bg-white">
                  {LOCATION_OPTIONS.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>
              <input type="number"min={0} step={50000} value={extraPrice} onChange={(e) =>setExtraPrice(e.target.value)} placeholder="Phụ thu (+VNĐ)"className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm" />
              <textarea rows={3} value={description} onChange={(e) =>setDescription(e.target.value)} placeholder="Mô tả concept..."className="w-full p-3 rounded-xl border border-[#DDD8CC] text-sm" />
              <div className="flex items-center gap-3">
                {imageUrl && <img src={imageUrl} alt="Preview"className="w-16 h-20 rounded-xl object-cover border" />}
                <input type="file"ref={fileRef} onChange={handleUpload} accept="image/*"className="hidden" />
                <button type="button"onClick={() =>fileRef.current?.click()} className="px-4 py-2 rounded-xl border border-[#8B9E7B] text-[#3E5C3B] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                  {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}Chọn ảnh mẫu *
                </button>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button"onClick={() =>setIsOpen(false)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">Huỷ</button>
                <button type="submit"className="px-6 py-2 rounded-full bg-[#E07A5F] text-white text-sm font-semibold cursor-pointer">Lưu</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
