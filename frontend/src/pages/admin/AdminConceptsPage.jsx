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
  MapPin,
  Eye,
  ExternalLink,
  Search,
  RotateCcw,
  Palette,
  Image as ImageIcon,
  Sparkles,
  Tag,
} from "lucide-react";

const LOCATION_OPTIONS = [
  "Tại Bơ Studio",
  "Ngoại cảnh",
  "Bơ Studio & Ngoại cảnh",
];

export default function AdminConceptsPage() {
  const [concepts, setConcepts] = useState([]);
  const [services, setServices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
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
  const [isSaving, setIsSaving] = useState(false);
  const fileRef = useRef(null);

  const fetchData = useCallback(async () => {
    try {
      const [cRes, sRes] = await Promise.all([
        axiosClient.get("/api/concepts"),
        axiosClient.get("/api/services"),
      ]);
      setConcepts(cRes.data?.data || []);
      setServices(sRes.data?.data || []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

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
    setDescription(c.description || "");
    setExtraPrice(c.extraPrice ?? 0);
    setImageUrl(c.imageUrl || "");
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
        serviceId,
        name,
        location,
        description,
        extraPrice: Number(extraPrice),
        imageUrl,
      };
      if (editing) {
        await axiosClient.put(`/api/admin/concepts/${editing.id}`, payload);
      } else {
        await axiosClient.post("/api/admin/concepts", payload);
      }
      setIsOpen(false);
      fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || "Thao tác thất bại.");
    } finally {
      setIsSaving(false);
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

  const stats = useMemo(() => {
    const total = concepts.length;
    const freeCount = concepts.filter((c) => Number(c.extraPrice || 0) <= 0).length;
    const paidCount = total - freeCount;
    const studioCount = concepts.filter((c) =>
      String(c.location || "").includes("Studio")
    ).length;
    return { total, freeCount, paidCount, studioCount };
  }, [concepts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return concepts.filter((c) => {
      if (selectedServiceFilter !== "ALL" && c.serviceId !== selectedServiceFilter)
        return false;
      if (locationFilter !== "ALL" && (c.location || "") !== locationFilter)
        return false;
      if (extraPriceFilter === "FREE" && Number(c.extraPrice || 0) > 0) return false;
      if (extraPriceFilter === "PAID" && Number(c.extraPrice || 0) <= 0) return false;
      if (q) {
        const hay = `${c.name || ""} ${c.description || ""} ${c.location || ""} ${
          c.serviceName || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [concepts, selectedServiceFilter, locationFilter, extraPriceFilter, searchQuery]);

  return (
    <div className="space-y-6 animate-fade-in text-[#1C261B]">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-[#D9DFC8] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-semibold tracking-wide">
              <Palette className="w-3.5 h-3.5" aria-hidden="true" />
              Danh Mục Phong Cách
            </span>
            <h1
              className="text-2xl sm:text-3xl font-bold text-[#1C261B] tracking-tight"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Danh Sách Concept
            </h1>
            <p className="text-sm text-[#51614F]">
              Thiết lập concept chụp, bối cảnh địa điểm và phụ thu gắn với từng gói dịch vụ.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-sm font-semibold shadow-xs transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Thêm concept mới</span>
          </button>
        </div>

        {/* Summary Metric Chips */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E5E8CE] text-[#263825] text-xs font-semibold">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tổng concept:</span>
            <span className="font-bold tabular-nums">{stats.total}</span>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] text-xs font-medium">
            <MapPin className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
            <span className="text-[#51614F]">Có bối cảnh Studio:</span>
            <span className="font-bold text-[#263825] tabular-nums">
              {stats.studioCount}
            </span>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] text-xs font-medium">
            <Tag className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
            <span className="text-[#51614F]">Miễn phí / Có phụ thu:</span>
            <span className="font-bold text-[#263825] tabular-nums">
              {stats.freeCount} / {stats.paidCount}
            </span>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-[#D9DFC8] shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="w-4 h-4 text-[#51614F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên concept, mô tả, gói chụp..."
            aria-label="Tìm kiếm concept"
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
          value={selectedServiceFilter}
          onChange={(e) => setSelectedServiceFilter(e.target.value)}
          aria-label="Lọc theo gói dịch vụ cha"
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 cursor-pointer"
        >
          <option value="ALL">Tất cả gói dịch vụ ({concepts.length})</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          aria-label="Lọc theo địa điểm chụp"
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 cursor-pointer"
        >
          <option value="ALL">Tất cả địa điểm</option>
          {LOCATION_OPTIONS.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <select
          value={extraPriceFilter}
          onChange={(e) => setExtraPriceFilter(e.target.value)}
          aria-label="Lọc theo phụ thu"
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 cursor-pointer"
        >
          <option value="ALL">Tất cả phụ thu</option>
          <option value="FREE">Miễn phí phụ thu</option>
          <option value="PAID">Có phụ thu</option>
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
          Hiển thị <strong className="text-[#1C261B]">{filtered.length}</strong> /{" "}
          {concepts.length} concept
        </span>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-[#D9DFC8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F6EC] border-b border-[#D9DFC8] text-xs font-semibold uppercase tracking-wider text-[#51614F] whitespace-nowrap">
              <tr>
                <th className="py-3.5 px-5">Ảnh Mẫu</th>
                <th className="py-3.5 px-5">Tên Concept</th>
                <th className="py-3.5 px-5">Địa Điểm Chụp</th>
                <th className="py-3.5 px-5">Gói Dịch Vụ Cha</th>
                <th className="py-3.5 px-5">Phụ Thu</th>
                <th className="py-3.5 px-5 text-right">Hành Động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9DFC8]/70">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-5">
                      <div className="w-14 h-18 rounded-xl bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5 space-y-2">
                      <div className="h-4 w-40 rounded bg-[#F4F6EC]" />
                      <div className="h-3 w-52 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-28 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-6 w-32 rounded-full bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-5 w-20 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="h-10 w-32 rounded-xl bg-[#F4F6EC] ml-auto" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 px-6 text-center">
                    <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center mb-3">
                      <Palette className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-[#1C261B]">
                      Không tìm thấy concept nào phù hợp
                    </p>
                    <p className="text-xs text-[#51614F] mt-1">
                      Thử điều chỉnh gói dịch vụ, địa điểm hoặc từ khóa tìm kiếm.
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
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-[#F7F8F3] transition-colors duration-150"
                  >
                    <td className="py-4 px-5">
                      {c.imageUrl ? (
                        <img
                          src={c.imageUrl}
                          alt={c.name}
                          loading="lazy"
                          className="w-14 h-18 rounded-xl object-cover border border-[#D9DFC8] shadow-2xs shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-18 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] flex items-center justify-center text-[#5F7B5C] shrink-0">
                          <ImageIcon className="w-5 h-5" aria-hidden="true" />
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-5 min-w-[200px]">
                      <p className="font-bold text-[#1C261B] leading-snug">{c.name}</p>
                      <p className="text-xs text-[#51614F] line-clamp-1 mt-0.5 max-w-sm">
                        {c.description || "Chưa có mô tả"}
                      </p>
                    </td>
                    <td className="py-4 px-5 text-xs font-medium text-[#1C261B] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F4F6EC] border border-[#D9DFC8] whitespace-nowrap">
                        <MapPin className="w-3.5 h-3.5 text-[#5F7B5C] shrink-0" aria-hidden="true" />
                        {c.location || "Tại Bơ Studio"}
                      </span>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className="inline-block whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8]">
                        {c.serviceName}
                      </span>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      {Number(c.extraPrice || 0) > 0 ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#FDF2EE] text-[#9E472F] border border-[#F2CFC3] tabular-nums">
                          +{formatVND(c.extraPrice)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F4F6EC] text-[#263825] border border-[#D9DFC8]">
                          Miễn phí
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewing(c)}
                          title="Xem chi tiết"
                          aria-label={`Xem chi tiết concept ${c.name}`}
                          className="w-11 h-11 rounded-xl border border-[#D9DFC8] bg-white text-[#263825] hover:bg-[#E5E8CE]/70 hover:border-[#789575] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                        >
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          title="Chỉnh sửa"
                          aria-label={`Chỉnh sửa concept ${c.name}`}
                          className="w-11 h-11 rounded-xl border border-[#D9DFC8] bg-white text-[#1C261B] hover:bg-[#F4F6EC] hover:border-[#789575] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          title="Xóa"
                          aria-label={`Xóa concept ${c.name}`}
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
          aria-labelledby="concept-detail-modal-title"
          onClick={() => setViewing(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#D9DFC8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-64 bg-[#F4F6EC] border-b border-[#D9DFC8] shrink-0">
              {viewing.imageUrl ? (
                <img
                  src={viewing.imageUrl}
                  alt={viewing.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#51614F] text-sm">
                  Chưa có ảnh mẫu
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
                {viewing.extraPrice > 0
                  ? `Phụ thu +${formatVND(viewing.extraPrice)}`
                  : "Miễn phí phụ thu"}
              </span>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5F7B5C]">
                  Chi Tiết Concept Chụp
                </p>
                <h3
                  id="concept-detail-modal-title"
                  className="font-serif text-2xl font-bold text-[#1C261B] mt-0.5"
                >
                  {viewing.name}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
                  <span className="px-3 py-1 rounded-full font-semibold bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8]">
                    {viewing.serviceName}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#5F7B5C]" aria-hidden="true" />
                    {viewing.location}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F7F8F3] border border-[#D9DFC8] text-sm text-[#1C261B] leading-relaxed whitespace-pre-line max-h-44 overflow-y-auto">
                {viewing.description || "Chưa có mô tả chi tiết cho concept này."}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#D9DFC8]">
                <a
                  href={`/dich-vu/${viewing.serviceSlug || viewing.serviceId}/concept/${
                    viewing.slug || viewing.id
                  }`}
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
          aria-labelledby="concept-form-modal-title"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#D9DFC8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center px-6 py-4 bg-[#F7F8F3] border-b border-[#D9DFC8]">
              <div>
                <h3
                  id="concept-form-modal-title"
                  className="font-serif text-xl font-bold text-[#1C261B]"
                >
                  {editing ? "Chỉnh Sửa Concept" : "Thêm Concept Mới"}
                </h3>
                <p className="text-xs text-[#51614F] mt-0.5">
                  Gắn concept vào gói chụp và chọn địa điểm chuẩn hóa.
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
                  htmlFor="concept-service"
                  className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                >
                  Gói dịch vụ cha <span className="text-red-600">*</span>
                </label>
                <select
                  id="concept-service"
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="concept-name"
                  className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                >
                  Tên concept <span className="text-red-600">*</span>
                </label>
                <input
                  id="concept-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Nàng Thơ Vườn Nắng"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                />
              </div>

              {/* LỖ HỔNG #9: Chọn địa điểm chuẩn ảnh hưởng trực tiếp công suất phòng & đệm di chuyển ngoại cảnh */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="concept-location"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Địa điểm chụp
                  </label>
                  <select
                    id="concept-location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  >
                    {LOCATION_OPTIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[#51614F] mt-1">
                    Ảnh hưởng công suất phòng &amp; đệm di chuyển ngoại cảnh.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="concept-extra-price"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Phụ thu (+VNĐ)
                  </label>
                  <input
                    id="concept-extra-price"
                    type="number"
                    min={0}
                    step={50000}
                    value={extraPrice}
                    onChange={(e) => setExtraPrice(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] tabular-nums focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                  <p className="text-[11px] text-[#51614F] mt-1">
                    Nhập 0 nếu concept miễn phí phụ thu.
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="concept-description"
                  className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                >
                  Mô tả concept
                </label>
                <textarea
                  id="concept-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả tone màu, ánh sáng, trang phục gợi ý..."
                  className="w-full p-3.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                  Ảnh mẫu concept <span className="text-red-600">*</span>
                </span>
                <div className="flex items-center gap-3.5 p-3 rounded-xl border border-dashed border-[#789575] bg-[#F4F6EC]">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt="Xem trước ảnh mẫu concept"
                      className="w-16 h-20 rounded-xl object-cover border border-[#D9DFC8] shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-20 rounded-xl bg-white border border-[#D9DFC8] flex items-center justify-center text-[#5F7B5C] shrink-0">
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
                      <span>{isUploading ? "Đang tải lên..." : "Chọn ảnh mẫu"}</span>
                    </button>
                    <p className="text-[11px] text-[#51614F]">
                      Ưu tiên ảnh dọc tỷ lệ 3:4 hoặc 4:5 để hiển thị đẹp trên lưới concept.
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
                  {isSaving ? "Đang lưu..." : "Lưu concept"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
