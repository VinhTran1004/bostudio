import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  X,
  Loader2,
  Camera,
  Clock,
  Eye,
  ExternalLink,
  Search,
  RotateCcw,
  Sparkles,
  Image as ImageIcon,
  Layers,
  Tag,
} from "lucide-react";

export default function AdminServicesPage() {
  const [services, setServices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [priceFilter, setPriceFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("DEFAULT");
  const [viewing, setViewing] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("");
  const [basePrice, setBasePrice] = useState(0);
  const [includedRetouchCount, setIncludedRetouchCount] = useState(10);
  const [extraRetouchPrice, setExtraRetouchPrice] = useState(50000);
  const [imageUrl, setImageUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fileRef = useRef(null);

  const fetchServices = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/services");
      setServices(res.data?.data || []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  useEffect(() => {
    if (!viewing && !isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setViewing(null);
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewing, isOpen]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setDuration("90 - 120 phút");
    setBasePrice(1000000);
    setIncludedRetouchCount(10);
    setExtraRetouchPrice(50000);
    setImageUrl("");
    setIsOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setName(s.name);
    setDescription(s.description || "");
    setDuration(s.duration || "");
    setBasePrice(s.basePrice ?? 0);
    setIncludedRetouchCount(s.includedRetouchCount ?? 10);
    setExtraRetouchPrice(s.extraRetouchPrice ?? 50000);
    setImageUrl(s.imageUrl || "");
    setIsOpen(true);
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await axiosClient.post("/api/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setImageUrl(res.data.url);
    } catch {
      alert("Upload ảnh thất bại.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        name,
        description,
        duration,
        basePrice: Number(basePrice),
        includedRetouchCount: Number(includedRetouchCount),
        extraRetouchPrice: Number(extraRetouchPrice),
        imageUrl,
      };
      if (editing) {
        await axiosClient.put(`/api/admin/services/${editing.id}`, payload);
      } else {
        await axiosClient.post("/api/admin/services", payload);
      }
      setIsOpen(false);
      fetchServices();
    } catch (err) {
      alert(err?.response?.data?.error || "Thao tác thất bại.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (s) => {
    if (!confirm(`Xác nhận xóa dịch vụ "${s.name}"?`)) return;
    try {
      await axiosClient.delete(`/api/admin/services/${s.id}`);
      fetchServices();
    } catch (err) {
      alert(err?.response?.data?.error || "Không thể xóa dịch vụ.");
    }
  };

  const hasActiveFilter =
    searchQuery.trim() !== "" || priceFilter !== "ALL" || sortBy !== "DEFAULT";

  const resetFilters = () => {
    setSearchQuery("");
    setPriceFilter("ALL");
    setSortBy("DEFAULT");
  };

  const stats = useMemo(() => {
    const total = services.length;
    if (total === 0) {
      return { total: 0, avgPrice: 0, avgRetouch: 0 };
    }
    const sumPrice = services.reduce((acc, s) => acc + Number(s.basePrice || 0), 0);
    const sumRetouch = services.reduce(
      (acc, s) => acc + Number(s.includedRetouchCount ?? 10),
      0
    );
    return {
      total,
      avgPrice: Math.round(sumPrice / total),
      avgRetouch: Math.round(sumRetouch / total),
    };
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = services.filter((s) => {
      if (q) {
        const hay = `${s.name || ""} ${s.duration || ""} ${s.description || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const price = Number(s.basePrice || 0);
      if (priceFilter === "UNDER_1_5M" && price >= 1500000) return false;
      if (priceFilter === "1_5M_TO_3M" && (price < 1500000 || price > 3000000)) return false;
      if (priceFilter === "OVER_3M" && price <= 3000000) return false;
      return true;
    });

    if (sortBy === "PRICE_ASC")
      return [...list].sort((a, b) => Number(a.basePrice || 0) - Number(b.basePrice || 0));
    if (sortBy === "PRICE_DESC")
      return [...list].sort((a, b) => Number(b.basePrice || 0) - Number(a.basePrice || 0));
    if (sortBy === "NAME_ASC")
      return [...list].sort((a, b) =>
        String(a.name || "").localeCompare(String(b.name || ""), "vi")
      );
    return list;
  }, [services, searchQuery, priceFilter, sortBy]);

  return (
    <div className="space-y-6 animate-fade-in text-[#1C261B]">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-[#D9DFC8] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-semibold tracking-wide">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              Danh Mục Gói Chụp
            </span>
            <h1
              className="text-2xl sm:text-3xl font-bold text-[#1C261B] tracking-tight"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Danh Sách Dịch Vụ
            </h1>
            <p className="text-sm text-[#51614F]">
              Quản lý gói chụp, thời lượng buổi chụp, giá niêm yết và định mức chỉnh sửa ảnh.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-sm font-semibold shadow-xs transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Thêm dịch vụ</span>
          </button>
        </div>

        {/* Summary Metric Chips */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E5E8CE] text-[#263825] text-xs font-semibold">
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tổng gói dịch vụ:</span>
            <span className="font-bold tabular-nums">{stats.total}</span>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] text-xs font-medium">
            <Tag className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
            <span className="text-[#51614F]">Giá trung bình:</span>
            <span className="font-bold text-[#263825] tabular-nums">
              {formatVND(stats.avgPrice)}
            </span>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] text-xs font-medium">
            <Sparkles className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
            <span className="text-[#51614F]">Retouch TB/gói:</span>
            <span className="font-bold text-[#263825] tabular-nums">
              {stats.avgRetouch} ảnh
            </span>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-[#D9DFC8] shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="w-4 h-4 text-[#51614F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên gói, thời lượng, mô tả..."
            aria-label="Tìm kiếm gói dịch vụ"
            className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#51614F] hover:bg-[#E5E8CE]/70 hover:text-[#1C261B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <select
          value={priceFilter}
          onChange={(e) => setPriceFilter(e.target.value)}
          aria-label="Lọc theo khoảng giá"
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 cursor-pointer"
        >
          <option value="ALL">Tất cả mức giá</option>
          <option value="UNDER_1_5M">Dưới 1.500.000 VNĐ</option>
          <option value="1_5M_TO_3M">1.500.000 – 3.000.000 VNĐ</option>
          <option value="OVER_3M">Trên 3.000.000 VNĐ</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sắp xếp dịch vụ"
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 cursor-pointer"
        >
          <option value="DEFAULT">Sắp xếp: Mặc định</option>
          <option value="PRICE_ASC">Giá: Thấp đến cao</option>
          <option value="PRICE_DESC">Giá: Cao đến thấp</option>
          <option value="NAME_ASC">Tên: A → Z</option>
        </select>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] bg-white text-xs font-semibold text-[#263825] hover:bg-[#F4F6EC] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Xóa lọc</span>
          </button>
        )}

        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F4F6EC] text-xs text-[#51614F] ml-auto tabular-nums">
          Hiển thị <strong className="text-[#1C261B]">{filteredServices.length}</strong> /{" "}
          {services.length} dịch vụ
        </span>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-[#D9DFC8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F6EC] border-b border-[#D9DFC8] text-xs font-semibold uppercase tracking-wider text-[#51614F] whitespace-nowrap">
              <tr>
                <th className="py-3.5 px-5">Ảnh Đại Diện</th>
                <th className="py-3.5 px-5">Tên Dịch Vụ</th>
                <th className="py-3.5 px-5">Định Mức Chỉnh Sửa</th>
                <th className="py-3.5 px-5">Giá Niêm Yết</th>
                <th className="py-3.5 px-5 text-right">Hành Động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9DFC8]/70">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-5">
                      <div className="w-16 h-16 rounded-xl bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5 space-y-2">
                      <div className="h-4 w-44 rounded bg-[#F4F6EC]" />
                      <div className="h-3 w-28 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5 space-y-2">
                      <div className="h-4 w-28 rounded bg-[#F4F6EC]" />
                      <div className="h-3 w-36 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-5 w-24 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="h-10 w-32 rounded-xl bg-[#F4F6EC] ml-auto" />
                    </td>
                  </tr>
                ))
              ) : filteredServices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-14 px-6 text-center">
                    <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center mb-3">
                      <Camera className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-[#1C261B]">
                      Không tìm thấy gói dịch vụ nào phù hợp
                    </p>
                    <p className="text-xs text-[#51614F] mt-1">
                      Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc mức giá.
                    </p>
                    {hasActiveFilter && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="mt-4 inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#E5E8CE] hover:bg-[#D9DFC8] text-[#263825] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        Đặt lại bộ lọc
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredServices.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-[#F7F8F3] transition-colors duration-150"
                  >
                    <td className="py-4 px-5">
                      {s.imageUrl ? (
                        <img
                          src={s.imageUrl}
                          alt={s.name}
                          loading="lazy"
                          className="w-16 h-16 rounded-xl object-cover border border-[#D9DFC8] shadow-2xs shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] flex items-center justify-center text-[#5F7B5C] shrink-0">
                          <Camera className="w-6 h-6" aria-hidden="true" />
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-5 min-w-[220px]">
                      <p className="font-bold text-[#1C261B] leading-snug">{s.name}</p>
                      <p className="text-xs text-[#51614F] inline-flex items-center gap-1.5 mt-1">
                        <Clock className="w-3.5 h-3.5 text-[#5F7B5C]" aria-hidden="true" />
                        <span>{s.duration || "Chưa cập nhật"}</span>
                      </p>
                      {s.description && (
                        <p className="text-xs text-[#51614F] line-clamp-1 mt-0.5 max-w-md">
                          {s.description}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E5E8CE] text-[#263825] tabular-nums">
                        {s.includedRetouchCount ?? 10} ảnh miễn phí
                      </span>
                      <p className="text-xs text-[#51614F] mt-1 tabular-nums">
                        Thêm: +{formatVND(s.extraRetouchPrice ?? 50000)}/ảnh
                      </p>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className="text-sm font-bold text-[#263825] tabular-nums">
                        {formatVND(s.basePrice)}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewing(s)}
                          title="Xem chi tiết"
                          aria-label={`Xem chi tiết dịch vụ ${s.name}`}
                          className="w-11 h-11 rounded-xl border border-[#D9DFC8] bg-white text-[#263825] hover:bg-[#E5E8CE]/70 hover:border-[#789575] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                        >
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          title="Chỉnh sửa"
                          aria-label={`Chỉnh sửa dịch vụ ${s.name}`}
                          className="w-11 h-11 rounded-xl border border-[#D9DFC8] bg-white text-[#1C261B] hover:bg-[#F4F6EC] hover:border-[#789575] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s)}
                          title="Xóa"
                          aria-label={`Xóa dịch vụ ${s.name}`}
                          className="w-11 h-11 rounded-xl border border-red-200 bg-white text-red-700 hover:bg-red-50 hover:border-red-300 inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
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

      {/* View Detail Modal */}
      {viewing && (
        <div
          className="fixed inset-0 z-50 bg-[#1C261B]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-detail-modal-title"
          onClick={() => setViewing(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#D9DFC8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-56 bg-[#F4F6EC] border-b border-[#D9DFC8] shrink-0">
              {viewing.imageUrl ? (
                <img
                  src={viewing.imageUrl}
                  alt={viewing.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#5F7B5C]">
                  <Camera className="w-12 h-12" aria-hidden="true" />
                </div>
              )}
              <button
                type="button"
                onClick={() => setViewing(null)}
                aria-label="Đóng hộp thoại chi tiết"
                className="absolute top-3.5 right-3.5 w-11 h-11 rounded-full bg-white/95 text-[#1C261B] hover:bg-white border border-[#D9DFC8] shadow-sm inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
              <span className="absolute bottom-3.5 left-4 px-3.5 py-1.5 rounded-full bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8] text-sm font-bold shadow-sm tabular-nums">
                {formatVND(viewing.basePrice)}
              </span>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5F7B5C]">
                  Chi Tiết Gói Dịch Vụ
                </p>
                <h3
                  id="service-detail-modal-title"
                  className="font-serif text-2xl font-bold text-[#1C261B] mt-0.5"
                >
                  {viewing.name}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs text-[#51614F]">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F6EC] border border-[#D9DFC8] text-[#263825] font-medium">
                    <Clock className="w-3.5 h-3.5 text-[#5F7B5C]" aria-hidden="true" />
                    {viewing.duration}
                  </span>
                  {viewing.slug && (
                    <span className="px-3 py-1 rounded-full bg-[#F4F6EC] border border-[#D9DFC8] font-mono text-[11px] text-[#51614F]">
                      /dich-vu/{viewing.slug}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8]">
                  <span className="block text-[#51614F]">Định mức retouch miễn phí</span>
                  <span className="block text-sm font-bold text-[#263825] mt-1 tabular-nums">
                    {viewing.includedRetouchCount ?? 10} ảnh
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8]">
                  <span className="block text-[#51614F]">Phí retouch thêm</span>
                  <span className="block text-sm font-bold text-[#263825] mt-1 tabular-nums">
                    +{formatVND(viewing.extraRetouchPrice ?? 50000)} / ảnh
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F7F8F3] border border-[#D9DFC8] text-sm text-[#1C261B] leading-relaxed whitespace-pre-line max-h-44 overflow-y-auto">
                {viewing.description || "Chưa có mô tả chi tiết cho gói dịch vụ này."}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#D9DFC8]">
                <a
                  href={`/dich-vu/${viewing.slug || viewing.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#263825] bg-[#E5E8CE] hover:bg-[#D9DFC8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  <span>Xem trên trang khách</span>
                </a>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewing;
                      setViewing(null);
                      openEdit(target);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#D9DFC8] text-xs font-semibold text-[#1C261B] hover:bg-[#F4F6EC] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Chỉnh sửa</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewing(null)}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C261B]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-form-modal-title"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#D9DFC8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center px-6 py-4 bg-[#F7F8F3] border-b border-[#D9DFC8]">
              <div>
                <h3
                  id="service-form-modal-title"
                  className="font-serif text-xl font-bold text-[#1C261B]"
                >
                  {editing ? "Chỉnh Sửa Dịch Vụ" : "Thêm Dịch Vụ Mới"}
                </h3>
                <p className="text-xs text-[#51614F] mt-0.5">
                  Điền thông tin gói chụp hiển thị trên hệ thống đặt lịch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Đóng biểu mẫu"
                className="w-11 h-11 rounded-xl border border-[#D9DFC8] bg-white text-[#1C261B] hover:bg-[#F4F6EC] inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label
                  htmlFor="service-name"
                  className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                >
                  Tên gói dịch vụ <span className="text-red-600">*</span>
                </label>
                <input
                  id="service-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Gói Chụp Chân Dung Nàng Thơ"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="service-duration"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Thời lượng <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="service-duration"
                    type="text"
                    required
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="VD: 90 - 120 phút"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                </div>
                <div>
                  <label
                    htmlFor="service-base-price"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Giá gốc (VNĐ) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="service-base-price"
                    type="number"
                    min={0}
                    step={50000}
                    required
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    placeholder="1000000"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] tabular-nums focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="service-retouch-count"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Số ảnh chỉnh sửa trong gói <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="service-retouch-count"
                    type="number"
                    min={1}
                    required
                    value={includedRetouchCount}
                    onChange={(e) => setIncludedRetouchCount(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] tabular-nums focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                </div>
                <div>
                  <label
                    htmlFor="service-extra-retouch"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Phụ phí thêm/ảnh (VNĐ) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="service-extra-retouch"
                    type="number"
                    min={0}
                    step={10000}
                    required
                    value={extraRetouchPrice}
                    onChange={(e) => setExtraRetouchPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] tabular-nums focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="service-description"
                  className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                >
                  Mô tả gói dịch vụ
                </label>
                <textarea
                  id="service-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả quyền lợi, trang phục, đạo cụ đi kèm..."
                  className="w-full p-3.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                  Ảnh đại diện gói chụp
                </span>
                <div className="flex items-center gap-3.5 p-3 rounded-xl border border-dashed border-[#789575] bg-[#F4F6EC]">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt="Xem trước ảnh dịch vụ"
                      className="w-16 h-16 rounded-xl object-cover border border-[#D9DFC8] shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-white border border-[#D9DFC8] flex items-center justify-center text-[#5F7B5C] shrink-0">
                      <ImageIcon className="w-6 h-6" aria-hidden="true" />
                    </div>
                  )}
                  <input
                    type="file"
                    ref={fileRef}
                    onChange={handleUpload}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={isUploading}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#789575] text-[#263825] hover:bg-[#E5E8CE]/60 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                    >
                      {isUploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{isUploading ? "Đang tải lên..." : "Tải ảnh đại diện"}</span>
                    </button>
                    <p className="text-[11px] text-[#51614F]">
                      Định dạng JPG, PNG, WebP rõ nét (tỷ lệ vuông hoặc 4:3).
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#D9DFC8]">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="min-h-[44px] px-5 py-2 rounded-xl border border-[#D9DFC8] bg-white hover:bg-[#F4F6EC] text-[#1C261B] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isUploading}
                  className="min-h-[44px] px-6 py-2 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
                >
                  {isSaving ? "Đang lưu..." : "Lưu dịch vụ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
