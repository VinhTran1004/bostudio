import { useEffect, useState, useCallback, useRef } from "react";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { Plus, Pencil, Trash2, Upload, X, Loader2, MapPin } from "lucide-react";

const LOCATION_OPTIONS = [
  "Tại Bơ Studio",
  "Ngoại cảnh",
  "Bơ Studio & Ngoại cảnh",
];

export default function AdminConceptsPage() {
  const [concepts, setConcepts] = useState([]);
  const [services, setServices] = useState([]);
  const [selectedServiceFilter, setSelectedServiceFilter] = useState("ALL");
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

  const filtered =
    selectedServiceFilter === "ALL" ? concepts : concepts.filter((c) =>c.serviceId === selectedServiceFilter);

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

      <div className="bg-white rounded-2xl p-4 border border-[#DDD8CC]">
        <select value={selectedServiceFilter} onChange={(e) =>setSelectedServiceFilter(e.target.value)} className="px-4 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5]">
          <option value="ALL">Tất cả các gói dịch vụ ({concepts.length})</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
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
              {filtered.map((c) => (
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
                      <button onClick={() =>openEdit(c)} className="p-2 rounded-xl border border-[#DDD8CC] cursor-pointer"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() =>handleDelete(c)} className="p-2 rounded-xl border border-red-200 text-red-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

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
