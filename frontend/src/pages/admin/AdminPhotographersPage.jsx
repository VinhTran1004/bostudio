import { useEffect, useState, useCallback, useRef } from "react";
import axiosClient from "../../api/axiosClient";
import { Plus, Pencil, Trash2, Upload, X, CalendarOff, Loader2, KeyRound, CheckCircle2 } from "lucide-react";

export default function AdminPhotographersPage() {
  const [photographers, setPhotographers] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [fullName, setFullName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [experienceYears, setExperienceYears] = useState(2);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  // Modal cấp tài khoản đăng nhập cho Nhiếp ảnh gia (PHOTOGRAPHER)
  const [accountTarget, setAccountTarget] = useState(null);
  const [accountEmail, setAccountEmail] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);

  // Lịch nghỉ phép
  const [leavePhotogId, setLeavePhotogId] = useState("");
  const [leaveDate, setLeaveDate] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const fileRef = useRef(null);

  const fetchData = useCallback(async () => {
    const [pRes, lRes] = await Promise.all([
      axiosClient.get("/api/photographers"),
      axiosClient.get("/api/photographers/leaves"),
    ]);
    const list = pRes.data?.data || [];
    setPhotographers(list);
    setLeaves(lRes.data?.data || []);
    if (!leavePhotogId && list.length >0) setLeavePhotogId(list[0].id);
  }, [leavePhotogId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    setEditing(null);
    setFullName("");
    setSpecialty("");
    setExperienceYears(2);
    setAvatarUrl("");
    setBio("");
    setIsOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setFullName(p.fullName);
    setSpecialty(p.specialty);
    setExperienceYears(p.experienceYears);
    setAvatarUrl(p.avatarUrl);
    setBio(p.bio || "");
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
      setAvatarUrl(res.data.url);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = { fullName, specialty, experienceYears: Number(experienceYears), avatarUrl, bio };
      if (editing) {
        await axiosClient.put(`/api/admin/photographers/${editing.id}`, payload);
      } else {
        await axiosClient.post("/api/admin/photographers", payload);
      }
      setIsOpen(false);
      fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || "Thao tác thất bại.");
    }
  };

  const handleDelete = async (p) => {
    if (!confirm(`Xác nhận xóa nhiếp ảnh gia "${p.fullName}"?`)) return;
    try {
      await axiosClient.delete(`/api/admin/photographers/${p.id}`);
      fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || "Không thể xóa.");
    }
  };

  const handleAddLeave = async (e) => {
    e.preventDefault();
    if (!leavePhotogId || !leaveDate) return;
    try {
      await axiosClient.post("/api/admin/photographers/leaves", {
        photographerId: leavePhotogId,
        date: leaveDate,
        reason: leaveReason,
      });
      setLeaveDate("");
      setLeaveReason("");
      fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || "Không thể đăng ký nghỉ phép.");
    }
  };

  const handleDeleteLeave = async (leaveId) => {
    await axiosClient.delete(`/api/admin/photographers/leaves/${leaveId}`);
    fetchData();
  };

  const openAccountModal = (p) => {
    setAccountTarget(p);
    setAccountEmail(p.accountEmail || "");
    setAccountPassword("");
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!accountTarget) return;
    setSavingAccount(true);
    try {
      const res = await axiosClient.post(`/api/admin/photographers/${accountTarget.id}/account`, {
        email: accountEmail,
        password: accountPassword,
      });
      alert(res.data?.message || "Đã cấp tài khoản thành công!");
      setAccountTarget(null);
      fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || "Không thể cấp tài khoản.");
    } finally {
      setSavingAccount(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Đội Ngũ Nghệ Sĩ</p>
          <h1 className="text-3xl font-bold text-[#1E231D]"style={{ fontFamily: "'Playfair Display', serif" }}>
            Quản Lý Nhiếp Ảnh Gia
          </h1>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E07A5F] text-white text-sm font-semibold cursor-pointer">
          <Plus className="w-4 h-4" />Thêm thợ ảnh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {photographers.map((p) => (
          <div key={p.id} className="bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm space-y-4">
            <div className="flex items-center gap-4">
              <img src={p.avatarUrl} alt={p.fullName} className="w-16 h-16 rounded-2xl object-cover object-top shrink-0 border" />
              <div className="flex-1 min-w-0">
                <h3 className="font-serif text-lg font-bold truncate">{p.fullName}</h3>
                <p className="text-xs text-[#8B9E7B] font-semibold">{p.experienceYears} năm kinh nghiệm</p>
                <p className="text-xs text-[#8C9488] truncate">{p.specialty}</p>
                {p.accountEmail ? (
                  <p className="text-[11px] text-emerald-700 font-medium inline-flex items-center gap-1 mt-1 truncate max-w-full">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{p.accountEmail}</span>
                  </p>
                ) : (
                  <p className="text-[11px] text-amber-700 mt-1">Chưa cấp tài khoản đăng nhập</p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#DDD8CC]">
              <button
                type="button"
                onClick={() => openAccountModal(p)}
                className="px-3 py-1.5 rounded-xl border border-[#8B9E7B] text-[#3E5C3B] hover:bg-[#8B9E7B]/10 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{p.accountEmail ? "Đổi tài khoản" : "Cấp tài khoản"}</span>
              </button>
              <button onClick={() => openEdit(p)} className="px-3 py-1.5 rounded-xl border border-[#DDD8CC] text-xs cursor-pointer"><Pencil className="w-3.5 h-3.5 inline mr-1" />Sửa</button>
              <button onClick={() => handleDelete(p)} className="px-3 py-1.5 rounded-xl border border-red-200 text-red-500 text-xs cursor-pointer"><Trash2 className="w-3.5 h-3.5 inline mr-1" />Xóa</button>
            </div>
          </div>
        ))}
      </div>

      {/* Quản lý lịch nghỉ phép */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm space-y-5">
        <h2 className="text-xl font-bold text-[#1E231D] flex items-center gap-2">
          <CalendarOff className="w-5 h-5 text-[#E07A5F]" />Lịch Nghỉ Phép Của Nhiếp Ảnh Gia
        </h2>
        <form onSubmit={handleAddLeave} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select value={leavePhotogId} onChange={(e) =>setLeavePhotogId(e.target.value)} className="px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] text-xs">
            {photographers.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
          </select>
          <input type="date"required value={leaveDate} onChange={(e) =>setLeaveDate(e.target.value)} className="px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] text-xs" />
          <input type="text"value={leaveReason} onChange={(e) =>setLeaveReason(e.target.value)} placeholder="Lý do nghỉ (tuỳ chọn)"className="px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] text-xs" />
          <button type="submit"className="px-4 py-2.5 rounded-xl bg-[#3E5C3B] text-white text-xs font-semibold cursor-pointer">+ Đăng ký nghỉ</button>
        </form>

        <div className="divide-y divide-[#DDD8CC]/60">
          {leaves.map((l) => (
            <div key={l.id} className="py-3 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-[#1E231D]">{l.photographerName}</span> · Ngày <strong>{l.date}</strong> ({l.reason || "Nghỉ phép"})
              </div>
              <button onClick={() =>handleDeleteLeave(l.id)} className="text-red-500 hover:underline cursor-pointer">Hủy nghỉ</button>
            </div>
          ))}
        </div>
      </div>

      {accountTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setAccountTarget(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center pb-3 border-b border-[#DDD8CC]">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#1E231D]">Cấp Tài Khoản Nhiếp Ảnh Gia</h3>
                <p className="text-xs text-[#8C9488]">{accountTarget.fullName}</p>
              </div>
              <button type="button" onClick={() => setAccountTarget(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-[#4F564D]">
              Tài khoản sẽ có vai trò <strong>PHOTOGRAPHER</strong>, chỉ được xem lịch chụp của chính mình, tải ảnh gốc/retouch và tự đăng ký nghỉ phép.
            </p>
            <form onSubmit={handleSaveAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E231D] mb-1">Email đăng nhập *</label>
                <input
                  type="email"
                  required
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                  placeholder="thoanh@bostudio.vn"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1E231D] mb-1">
                  {accountTarget.accountEmail ? "Mật khẩu mới *" : "Mật khẩu đăng nhập *"}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  placeholder="Ít nhất 6 ký tự"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setAccountTarget(null)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">
                  Huỷ
                </button>
                <button
                  type="submit"
                  disabled={savingAccount}
                  className="px-6 py-2 rounded-full bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingAccount ? "Đang lưu..." : "Lưu tài khoản"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-[#DDD8CC]">
              <h3 className="font-serif text-xl font-bold">{editing ? "Sửa Nhiếp Ảnh Gia" : "Thêm Nhiếp Ảnh Gia"}</h3>
              <button onClick={() =>setIsOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input type="text"required value={fullName} onChange={(e) =>setFullName(e.target.value)} placeholder="Họ và tên *"className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input type="text"required value={specialty} onChange={(e) =>setSpecialty(e.target.value)} placeholder="Sở trường"className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm" />
                <input type="number"min={1} value={experienceYears} onChange={(e) =>setExperienceYears(e.target.value)} placeholder="Số năm KN"className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm" />
              </div>
              <textarea rows={3} value={bio} onChange={(e) =>setBio(e.target.value)} placeholder="Giới thiệu ngắn..."className="w-full p-3 rounded-xl border border-[#DDD8CC] text-sm" />
              <div className="flex items-center gap-3">
                {avatarUrl && <img src={avatarUrl} alt="Avatar"className="w-14 h-14 rounded-full object-cover border" />}
                <input type="file"ref={fileRef} onChange={handleUpload} accept="image/*"className="hidden" />
                <button type="button"onClick={() =>fileRef.current?.click()} className="px-4 py-2 rounded-xl border border-[#8B9E7B] text-[#3E5C3B] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                  {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}Tải ảnh đại diện *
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
