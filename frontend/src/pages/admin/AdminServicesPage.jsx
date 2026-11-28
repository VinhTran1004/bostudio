import { useEffect, useState, useCallback, useRef } from "react";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import { Plus, Pencil, Trash2, Upload, X, Loader2, Camera, Clock } from "lucide-react";

export default function AdminServicesPage() {
  const [services, setServices] = useState([]);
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
  const fileRef = useRef(null);

  const fetchServices = useCallback(async () => {
    const res = await axiosClient.get("/api/services");
    setServices(res.data?.data || []);
  }, []);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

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
    setDescription(s.description);
    setDuration(s.duration);
    setBasePrice(s.basePrice);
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
      const res = await axiosClient.post("/api/upload", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setImageUrl(res.data.url);
    } catch {
      alert("Upload ảnh thất bại.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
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

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Quản Lý Gói Chụp</p>
          <h1 className="text-3xl font-bold text-[#1E231D]"style={{ fontFamily: "'Playfair Display', serif" }}>
            Danh Sách Dịch Vụ
          </h1>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E07A5F] text-white text-sm font-semibold cursor-pointer">
          <Plus className="w-4 h-4" />Thêm dịch vụ
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-[#DDD8CC] shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#FAF9F5] border-b border-[#DDD8CC] text-xs uppercase text-[#8C9488]">
            <tr>
              <th className="py-4 px-6">Ảnh</th>
              <th className="py-4 px-6">Tên Dịch Vụ</th>
              <th className="py-4 px-6">Định Mức Chỉnh Sửa</th>
              <th className="py-4 px-6">Giá Gốc</th>
              <th className="py-4 px-6 text-right">Hành Động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDD8CC]/60">
            {services.map((s) => (
              <tr key={s.id} className="hover:bg-[#FAF9F5]">
                <td className="py-4 px-6">
                  {s.imageUrl ? (
                    <img src={s.imageUrl} alt={s.name} className="w-16 h-16 rounded-2xl object-cover border border-[#DDD8CC]" />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] flex items-center justify-center text-[#8B9E7B]">
                      <Camera className="w-6 h-6" />
                    </div>
                  )}
                </td>
                <td className="py-4 px-6">
                  <p className="font-bold text-[#1E231D]">{s.name}</p>
                  <p className="text-xs text-[#8C9488] inline-flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" />
                    <span>{s.duration}</span>
                  </p>
                </td>
                <td className="py-4 px-6 text-xs">
                  <p className="font-semibold text-[#3E5C3B]">{s.includedRetouchCount ?? 10} ảnh miễn phí</p>
                  <p className="text-[#8C9488]">Thêm: +{formatVND(s.extraRetouchPrice ?? 50000)}/ảnh</p>
                </td>
                <td className="py-4 px-6 font-bold text-[#E07A5F]">{formatVND(s.basePrice)}</td>
                <td className="py-4 px-6 text-right">
                  <div className="inline-flex gap-2">
                    <button onClick={() =>openEdit(s)} className="p-2 rounded-xl border border-[#DDD8CC] hover:border-[#8B9E7B] cursor-pointer"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() =>handleDelete(s)} className="p-2 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-[#DDD8CC]">
              <h3 className="font-serif text-xl font-bold">{editing ? "Sửa Dịch Vụ" : "Thêm Dịch Vụ Mới"}</h3>
              <button onClick={() =>setIsOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input type="text"required value={name} onChange={(e) =>setName(e.target.value)} placeholder="Tên gói dịch vụ *"className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input type="text"required value={duration} onChange={(e) =>setDuration(e.target.value)} placeholder="Thời lượng (VD: 2 giờ)"className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm" />
                <input type="number"min={0} step={50000} required value={basePrice} onChange={(e) =>setBasePrice(e.target.value)} placeholder="Giá gốc (VNĐ)"className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4F564D] mb-1">Số ảnh chỉnh sửa trong gói</label>
                  <input type="number"min={1} required value={includedRetouchCount} onChange={(e) =>setIncludedRetouchCount(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-[#DDD8CC] text-sm" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4F564D] mb-1">Phụ phí thêm/ảnh (VNĐ)</label>
                  <input type="number"min={0} step={10000} required value={extraRetouchPrice} onChange={(e) =>setExtraRetouchPrice(e.target.value)} className="w-full px-4 py-2 rounded-xl border border-[#DDD8CC] text-sm" />
                </div>
              </div>
              <textarea rows={3} value={description} onChange={(e) =>setDescription(e.target.value)} placeholder="Mô tả gói dịch vụ..."className="w-full p-3 rounded-xl border border-[#DDD8CC] text-sm" />
              <div className="flex items-center gap-3">
                {imageUrl && <img src={imageUrl} alt="Preview"className="w-16 h-16 rounded-xl object-cover border" />}
                <input type="file"ref={fileRef} onChange={handleUpload} accept="image/*"className="hidden" />
                <button type="button"onClick={() =>fileRef.current?.click()} className="px-4 py-2 rounded-xl border border-[#8B9E7B] text-[#3E5C3B] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                  {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}Tải ảnh đại diện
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
