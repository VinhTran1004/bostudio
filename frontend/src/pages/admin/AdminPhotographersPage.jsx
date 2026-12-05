import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import axiosClient from "../../api/axiosClient";
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  X,
  CalendarOff,
  Loader2,
  KeyRound,
  CheckCircle2,
  Eye,
  ExternalLink,
  Search,
  RotateCcw,
  Award,
  Camera,
} from "lucide-react";

export default function AdminPhotographersPage() {
  const [photographers, setPhotographers] = useState([]);
  const [leaves, setLeaves] = useState([]);

  // Bộ lọc bảng nhiếp ảnh gia
  const [searchQuery, setSearchQuery] = useState("");
  const [expFilter, setExpFilter] = useState("ALL");
  const [accountFilter, setAccountFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("DEFAULT");

  // Modal xem chi tiết
  const [viewing, setViewing] = useState(null);

  // Modal thêm/sửa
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
  const [leaveFilterPhotogId, setLeaveFilterPhotogId] = useState("ALL");
  const fileRef = useRef(null);

  const fetchData = useCallback(async () => {
    const [pRes, lRes] = await Promise.all([
      axiosClient.get("/api/photographers"),
      axiosClient.get("/api/photographers/leaves"),
    ]);
    const list = pRes.data?.data || [];
    setPhotographers(list);
    setLeaves(lRes.data?.data || []);
    if (!leavePhotogId && list.length > 0) setLeavePhotogId(list[0].id);
  }, [leavePhotogId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!viewing && !accountTarget && !isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setViewing(null);
        setAccountTarget(null);
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewing, accountTarget, isOpen]);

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

  const hasActiveFilter =
    searchQuery.trim() !== "" || expFilter !== "ALL" || accountFilter !== "ALL" || sortBy !== "DEFAULT";

  const resetFilters = () => {
    setSearchQuery("");
    setExpFilter("ALL");
    setAccountFilter("ALL");
    setSortBy("DEFAULT");
  };

  const filteredPhotographers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = photographers.filter((p) => {
      if (q) {
        const hay = `${p.fullName || ""} ${p.specialty || ""} ${p.accountEmail || ""} ${p.bio || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const years = Number(p.experienceYears || 0);
      if (expFilter === "UNDER_3" && years >= 3) return false;
      if (expFilter === "3_TO_5" && (years < 3 || years > 5)) return false;
      if (expFilter === "OVER_5" && years <= 5) return false;
      if (accountFilter === "HAS_ACCOUNT" && !p.accountEmail) return false;
      if (accountFilter === "NO_ACCOUNT" && p.accountEmail) return false;
      return true;
    });

    if (sortBy === "EXP_DESC") return [...list].sort((a, b) => Number(b.experienceYears || 0) - Number(a.experienceYears || 0));
    if (sortBy === "EXP_ASC") return [...list].sort((a, b) => Number(a.experienceYears || 0) - Number(b.experienceYears || 0));
    if (sortBy === "NAME_ASC") return [...list].sort((a, b) => String(a.fullName || "").localeCompare(String(b.fullName || ""), "vi"));
    return list;
  }, [photographers, searchQuery, expFilter, accountFilter, sortBy]);

  const filteredLeaves = useMemo(() => {
    if (leaveFilterPhotogId === "ALL") return leaves;
    return leaves.filter((l) => l.photographerId === leaveFilterPhotogId);
  }, [leaves, leaveFilterPhotogId]);

  const viewingLeaves = useMemo(() => {
    if (!viewing) return [];
    return leaves.filter((l) => l.photographerId === viewing.id);
  }, [leaves, viewing]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Đội Ngũ Nghệ Sĩ</p>
          <h1 className="text-3xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Danh Sách Nhiếp Ảnh Gia
          </h1>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E07A5F] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Thêm thợ ảnh
        </button>
      </div>

      {/* Bộ lọc đồng bộ với trang Dịch vụ & Concept */}
      <div className="bg-white rounded-2xl p-4 border border-[#DDD8CC] flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#8C9488] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo họ tên, sở trường, email..."
            aria-label="Tìm kiếm nhiếp ảnh gia"
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] text-[#1E231D] focus:outline-none focus:border-[#3E5C3B]"
          />
        </div>
        <select
          value={expFilter}
          onChange={(e) => setExpFilter(e.target.value)}
          aria-label="Lọc theo kinh nghiệm"
          className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] text-[#1E231D]"
        >
          <option value="ALL">Tất cả kinh nghiệm</option>
          <option value="UNDER_3">Dưới 3 năm</option>
          <option value="3_TO_5">3 – 5 năm</option>
          <option value="OVER_5">Trên 5 năm</option>
        </select>
        <select
          value={accountFilter}
          onChange={(e) => setAccountFilter(e.target.value)}
          aria-label="Lọc theo tài khoản đăng nhập"
          className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] text-[#1E231D]"
        >
          <option value="ALL">Tất cả tài khoản</option>
          <option value="HAS_ACCOUNT">Đã cấp tài khoản</option>
          <option value="NO_ACCOUNT">Chưa cấp tài khoản</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sắp xếp nhiếp ảnh gia"
          className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] text-[#1E231D]"
        >
          <option value="DEFAULT">Sắp xếp: Mặc định</option>
          <option value="EXP_DESC">Kinh nghiệm: Cao đến thấp</option>
          <option value="EXP_ASC">Kinh nghiệm: Thấp đến cao</option>
          <option value="NAME_ASC">Tên: A → Z</option>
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
          Hiển thị <strong className="text-[#1E231D]">{filteredPhotographers.length}</strong> / {photographers.length} thợ ảnh
        </span>
      </div>

      {/* Bảng danh sách Nhiếp ảnh gia */}
      <div className="bg-white rounded-3xl border border-[#DDD8CC] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF9F5] border-b border-[#DDD8CC] text-xs uppercase text-[#8C9488] whitespace-nowrap">
              <tr>
                <th className="py-4 px-6">Ảnh</th>
                <th className="py-4 px-6">Nhiếp Ảnh Gia</th>
                <th className="py-4 px-6">Sở Trường</th>
                <th className="py-4 px-6">Kinh Nghiệm</th>
                <th className="py-4 px-6">Tài Khoản Đăng Nhập</th>
                <th className="py-4 px-6 text-right">Hành Động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD8CC]/60">
              {filteredPhotographers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-6 text-center text-sm text-[#4F564D]">
                    Không tìm thấy nhiếp ảnh gia nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                filteredPhotographers.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAF9F5]">
                    <td className="py-4 px-6">
                      {p.avatarUrl ? (
                        <img
                          src={p.avatarUrl}
                          alt={p.fullName}
                          className="w-14 h-14 rounded-2xl object-cover object-top border border-[#DDD8CC] shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] flex items-center justify-center text-[#8B9E7B]">
                          <Camera className="w-6 h-6" />
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-6 min-w-[200px]">
                      <p className="font-bold text-[#1E231D]">{p.fullName}</p>
                      <p className="text-xs text-[#8C9488] line-clamp-1 mt-0.5">
                        {p.bio || "Chưa có mô tả giới thiệu"}
                      </p>
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#8B9E7B]/15 text-[#3E5C3B] border border-[#8B9E7B]/30">
                        {p.specialty || "Đa phong cách"}
                      </span>
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E231D]">
                        <Award className="w-3.5 h-3.5 text-[#E07A5F]" />
                        {p.experienceYears} năm
                      </span>
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap">
                      {p.accountEmail ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          {p.accountEmail}
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                          Chưa cấp tài khoản
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => setViewing(p)}
                          title="Xem chi tiết"
                          aria-label={`Xem chi tiết nhiếp ảnh gia ${p.fullName}`}
                          className="p-2 rounded-xl border border-[#DDD8CC] text-[#3E5C3B] hover:border-[#8B9E7B] hover:bg-[#8B9E7B]/10 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openAccountModal(p)}
                          title={p.accountEmail ? "Đổi tài khoản đăng nhập" : "Cấp tài khoản đăng nhập"}
                          aria-label={`${p.accountEmail ? "Đổi" : "Cấp"} tài khoản cho ${p.fullName}`}
                          className="p-2 rounded-xl border border-[#8B9E7B] text-[#3E5C3B] hover:bg-[#8B9E7B]/10 cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="Chỉnh sửa"
                          aria-label={`Chỉnh sửa nhiếp ảnh gia ${p.fullName}`}
                          className="p-2 rounded-xl border border-[#DDD8CC] hover:border-[#8B9E7B] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          title="Xóa"
                          aria-label={`Xóa nhiếp ảnh gia ${p.fullName}`}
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

      {/* Quản lý lịch nghỉ phép */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DDD8CC] shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#1E231D] flex items-center gap-2">
            <CalendarOff className="w-5 h-5 text-[#E07A5F]" />
            Lịch Nghỉ Phép Của Nhiếp Ảnh Gia
          </h2>
          <select
            value={leaveFilterPhotogId}
            onChange={(e) => setLeaveFilterPhotogId(e.target.value)}
            aria-label="Lọc lịch nghỉ theo nhiếp ảnh gia"
            className="px-3.5 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] text-[#1E231D]"
          >
            <option value="ALL">Tất cả lịch nghỉ ({leaves.length})</option>
            {photographers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleAddLeave} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={leavePhotogId}
            onChange={(e) => setLeavePhotogId(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] text-xs"
          >
            {photographers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>
          <input
            type="date"
            required
            value={leaveDate}
            onChange={(e) => setLeaveDate(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] text-xs"
          />
          <input
            type="text"
            value={leaveReason}
            onChange={(e) => setLeaveReason(e.target.value)}
            placeholder="Lý do nghỉ (tuỳ chọn)"
            className="px-3.5 py-2.5 rounded-xl border border-[#DDD8CC] bg-[#FAF9F5] text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#3E5C3B] hover:bg-[#2F462D] text-white text-xs font-semibold cursor-pointer"
          >
            + Đăng ký nghỉ
          </button>
        </form>

        <div className="divide-y divide-[#DDD8CC]/60">
          {filteredLeaves.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#4F564D]">Hiện chưa có lịch nghỉ phép nào được đăng ký.</p>
          ) : (
            filteredLeaves.map((l) => (
              <div key={l.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-[#1E231D]">{l.photographerName}</span> · Ngày{" "}
                  <strong>{l.date}</strong> ({l.reason || "Nghỉ phép"})
                </div>
                <button onClick={() => handleDeleteLeave(l.id)} className="text-red-500 hover:underline cursor-pointer">
                  Hủy nghỉ
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Modal Xem chi tiết Nhiếp ảnh gia */}
      {viewing && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photographer-detail-modal-title"
          onClick={() => setViewing(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl border border-[#DDD8CC]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 bg-[#FAF9F5] border-b border-[#DDD8CC] flex items-center gap-4 relative">
              {viewing.avatarUrl ? (
                <img
                  src={viewing.avatarUrl}
                  alt={viewing.fullName}
                  className="w-20 h-20 rounded-2xl object-cover object-top border border-[#DDD8CC] shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-white border border-[#DDD8CC] flex items-center justify-center text-[#8B9E7B] shrink-0">
                  <Camera className="w-8 h-8" />
                </div>
              )}
              <div className="min-w-0 pr-8">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8B9E7B]">Hồ Sơ Nhiếp Ảnh Gia</p>
                <h3 id="photographer-detail-modal-title" className="font-serif text-2xl font-bold text-[#1E231D] truncate">
                  {viewing.fullName}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                  <span className="px-2.5 py-0.5 rounded-full font-semibold bg-[#8B9E7B]/15 text-[#3E5C3B] border border-[#8B9E7B]/30">
                    {viewing.specialty || "Đa phong cách"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#4F564D] font-semibold">
                    <Award className="w-3.5 h-3.5 text-[#E07A5F]" />
                    {viewing.experienceYears} năm kinh nghiệm
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewing(null)}
                aria-label="Đóng hộp thoại chi tiết"
                className="absolute top-4 right-4 p-2 rounded-full bg-white text-[#1E231D] hover:bg-[#F4F1EA] border border-[#DDD8CC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="block text-[#4F564D]">Tài khoản đăng nhập Cổng Thợ Chụp</span>
                  {viewing.accountEmail ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {viewing.accountEmail}
                    </span>
                  ) : (
                    <span className="block font-semibold text-amber-700 mt-0.5">Chưa được cấp tài khoản</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewing;
                    setViewing(null);
                    openAccountModal(target);
                  }}
                  className="px-3 py-1.5 rounded-full border border-[#8B9E7B] text-[#3E5C3B] hover:bg-[#8B9E7B]/10 font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {viewing.accountEmail ? "Đổi tài khoản" : "Cấp tài khoản"}
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC] text-sm text-[#4F564D] leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto">
                {viewing.bio || "Chưa có đoạn giới thiệu cho nhiếp ảnh gia này."}
              </div>

              {viewingLeaves.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#1E231D]">Ngày nghỉ phép đã đăng ký ({viewingLeaves.length}):</p>
                  <div className="flex flex-wrap gap-1.5">
                    {viewingLeaves.map((l) => (
                      <span
                        key={l.id}
                        className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-medium"
                      >
                        {l.date}{l.reason ? ` · ${l.reason}` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DDD8CC]">
                <a
                  href="/nhiep-anh-gia"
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

      {/* Modal cấp tài khoản */}
      {accountTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setAccountTarget(null)}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center pb-3 border-b border-[#DDD8CC]">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#1E231D]">Cấp Tài Khoản Nhiếp Ảnh Gia</h3>
                <p className="text-xs text-[#8C9488]">{accountTarget.fullName}</p>
              </div>
              <button type="button" onClick={() => setAccountTarget(null)} className="cursor-pointer" aria-label="Đóng">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#4F564D]">
              Tài khoản sẽ có vai trò <strong>PHOTOGRAPHER</strong>, chỉ được xem lịch chụp của chính mình, tải ảnh gốc/hậu kỳ và tự đăng ký nghỉ phép.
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

      {/* Modal thêm / sửa hồ sơ */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsOpen(false)}
        >
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center pb-3 border-b border-[#DDD8CC]">
              <h3 className="font-serif text-xl font-bold">{editing ? "Sửa Nhiếp Ảnh Gia" : "Thêm Nhiếp Ảnh Gia"}</h3>
              <button onClick={() => setIsOpen(false)} className="cursor-pointer" aria-label="Đóng">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Họ và tên *"
                className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="Sở trường"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm"
                />
                <input
                  type="number"
                  min={1}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  placeholder="Số năm KN"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm"
                />
              </div>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Giới thiệu ngắn..."
                className="w-full p-3 rounded-xl border border-[#DDD8CC] text-sm"
              />
              <div className="flex items-center gap-3">
                {avatarUrl && <img src={avatarUrl} alt="Avatar" className="w-14 h-14 rounded-full object-cover border" />}
                <input type="file" ref={fileRef} onChange={handleUpload} accept="image/*" className="hidden" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-4 py-2 rounded-xl border border-[#8B9E7B] text-[#3E5C3B] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  Tải ảnh đại diện *
                </button>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsOpen(false)} className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer">
                  Huỷ
                </button>
                <button type="submit" className="px-6 py-2 rounded-full bg-[#E07A5F] text-white text-sm font-semibold cursor-pointer">
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
