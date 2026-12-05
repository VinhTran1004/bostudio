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
  Users,
  ShieldCheck,
  CalendarDays,
  AlertCircle,
} from "lucide-react";

export default function AdminPhotographersPage() {
  const [photographers, setPhotographers] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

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
  const [isSaving, setIsSaving] = useState(false);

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
  const [isAddingLeave, setIsAddingLeave] = useState(false);
  const fileRef = useRef(null);

  const fetchData = useCallback(async () => {
    try {
      const [pRes, lRes] = await Promise.all([
        axiosClient.get("/api/photographers"),
        axiosClient.get("/api/photographers/leaves"),
      ]);
      const list = pRes.data?.data || [];
      setPhotographers(list);
      setLeaves(lRes.data?.data || []);
      if (!leavePhotogId && list.length > 0) setLeavePhotogId(list[0].id);
    } finally {
      setIsLoading(false);
    }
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
    setSpecialty(p.specialty || "");
    setExperienceYears(p.experienceYears ?? 1);
    setAvatarUrl(p.avatarUrl || "");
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
      const res = await axiosClient.post("/api/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setAvatarUrl(res.data.url);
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
        fullName,
        specialty,
        experienceYears: Number(experienceYears),
        avatarUrl,
        bio,
      };
      if (editing) {
        await axiosClient.put(`/api/admin/photographers/${editing.id}`, payload);
      } else {
        await axiosClient.post("/api/admin/photographers", payload);
      }
      setIsOpen(false);
      fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || "Thao tác thất bại.");
    } finally {
      setIsSaving(false);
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
    setIsAddingLeave(true);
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
    } finally {
      setIsAddingLeave(false);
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
      const res = await axiosClient.post(
        `/api/admin/photographers/${accountTarget.id}/account`,
        {
          email: accountEmail,
          password: accountPassword,
        }
      );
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
    searchQuery.trim() !== "" ||
    expFilter !== "ALL" ||
    accountFilter !== "ALL" ||
    sortBy !== "DEFAULT";

  const resetFilters = () => {
    setSearchQuery("");
    setExpFilter("ALL");
    setAccountFilter("ALL");
    setSortBy("DEFAULT");
  };

  const stats = useMemo(() => {
    const total = photographers.length;
    const withAccount = photographers.filter((p) => Boolean(p.accountEmail)).length;
    return {
      total,
      withAccount,
      withoutAccount: total - withAccount,
      totalLeaves: leaves.length,
    };
  }, [photographers, leaves]);

  const filteredPhotographers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = photographers.filter((p) => {
      if (q) {
        const hay = `${p.fullName || ""} ${p.specialty || ""} ${
          p.accountEmail || ""
        } ${p.bio || ""}`.toLowerCase();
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

    if (sortBy === "EXP_DESC")
      return [...list].sort(
        (a, b) => Number(b.experienceYears || 0) - Number(a.experienceYears || 0)
      );
    if (sortBy === "EXP_ASC")
      return [...list].sort(
        (a, b) => Number(a.experienceYears || 0) - Number(b.experienceYears || 0)
      );
    if (sortBy === "NAME_ASC")
      return [...list].sort((a, b) =>
        String(a.fullName || "").localeCompare(String(b.fullName || ""), "vi")
      );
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
    <div className="space-y-6 animate-fade-in text-[#1C261B]">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-[#D9DFC8] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-semibold tracking-wide">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              Đội Ngũ Nghệ Sĩ
            </span>
            <h1
              className="text-2xl sm:text-3xl font-bold text-[#1C261B] tracking-tight"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Danh Sách Nhiếp Ảnh Gia
            </h1>
            <p className="text-sm text-[#51614F]">
              Quản lý hồ sơ nhiếp ảnh gia, cấp tài khoản cổng thợ chụp và theo dõi lịch nghỉ phép.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-sm font-semibold shadow-xs transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Thêm thợ ảnh</span>
          </button>
        </div>

        {/* Summary Metric Chips */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E5E8CE] text-[#263825] text-xs font-semibold">
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tổng thợ ảnh:</span>
            <span className="font-bold tabular-nums">{stats.total}</span>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] text-xs font-medium">
            <ShieldCheck className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
            <span className="text-[#51614F]">Đã cấp / Chưa cấp TK:</span>
            <span className="font-bold text-[#263825] tabular-nums">
              {stats.withAccount} / {stats.withoutAccount}
            </span>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] text-xs font-medium">
            <CalendarDays className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
            <span className="text-[#51614F]">Lịch nghỉ đăng ký:</span>
            <span className="font-bold text-[#263825] tabular-nums">
              {stats.totalLeaves} ngày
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
            placeholder="Tìm theo họ tên, sở trường, email..."
            aria-label="Tìm kiếm nhiếp ảnh gia"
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
          value={expFilter}
          onChange={(e) => setExpFilter(e.target.value)}
          aria-label="Lọc theo kinh nghiệm"
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 cursor-pointer"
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
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 cursor-pointer"
        >
          <option value="ALL">Tất cả tài khoản</option>
          <option value="HAS_ACCOUNT">Đã cấp tài khoản</option>
          <option value="NO_ACCOUNT">Chưa cấp tài khoản</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sắp xếp nhiếp ảnh gia"
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 cursor-pointer"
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
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] bg-white text-xs font-semibold text-[#263825] hover:bg-[#F4F6EC] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Xóa lọc</span>
          </button>
        )}

        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F4F6EC] text-xs text-[#51614F] ml-auto tabular-nums">
          Hiển thị <strong className="text-[#1C261B]">{filteredPhotographers.length}</strong> /{" "}
          {photographers.length} thợ ảnh
        </span>
      </div>

      {/* Bảng danh sách Nhiếp ảnh gia */}
      <div className="bg-white rounded-2xl border border-[#D9DFC8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F6EC] border-b border-[#D9DFC8] text-xs font-semibold uppercase tracking-wider text-[#51614F] whitespace-nowrap">
              <tr>
                <th className="py-3.5 px-5">Ảnh</th>
                <th className="py-3.5 px-5">Nhiếp Ảnh Gia</th>
                <th className="py-3.5 px-5">Sở Trường</th>
                <th className="py-3.5 px-5">Kinh Nghiệm</th>
                <th className="py-3.5 px-5">Tài Khoản Đăng Nhập</th>
                <th className="py-3.5 px-5 text-right">Hành Động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9DFC8]/70">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-5">
                      <div className="w-14 h-14 rounded-xl bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5 space-y-2">
                      <div className="h-4 w-36 rounded bg-[#F4F6EC]" />
                      <div className="h-3 w-48 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-6 w-28 rounded-full bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-16 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-6 w-36 rounded-full bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="h-10 w-44 rounded-xl bg-[#F4F6EC] ml-auto" />
                    </td>
                  </tr>
                ))
              ) : filteredPhotographers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 px-6 text-center">
                    <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center mb-3">
                      <Camera className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-[#1C261B]">
                      Không tìm thấy nhiếp ảnh gia nào phù hợp
                    </p>
                    <p className="text-xs text-[#51614F] mt-1">
                      Thử thay đổi từ khóa hoặc đặt lại bộ lọc kinh nghiệm, tài khoản.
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
                filteredPhotographers.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[#F7F8F3] transition-colors duration-150"
                  >
                    <td className="py-4 px-5">
                      {p.avatarUrl ? (
                        <img
                          src={p.avatarUrl}
                          alt={p.fullName}
                          loading="lazy"
                          className="w-14 h-14 rounded-xl object-cover object-top border border-[#D9DFC8] shadow-2xs shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] flex items-center justify-center text-[#5F7B5C] shrink-0">
                          <Camera className="w-6 h-6" aria-hidden="true" />
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-5 min-w-[200px]">
                      <p className="font-bold text-[#1C261B] leading-snug">{p.fullName}</p>
                      <p className="text-xs text-[#51614F] line-clamp-1 mt-0.5 max-w-sm">
                        {p.bio || "Chưa có mô tả giới thiệu"}
                      </p>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8]">
                        {p.specialty || "Đa phong cách"}
                      </span>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C261B] tabular-nums">
                        <Award className="w-4 h-4 text-[#5F7B5C]" aria-hidden="true" />
                        {p.experienceYears} năm
                      </span>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      {p.accountEmail ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E5E8CE] text-[#263825] border border-[#C6D2B8]">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#5F7B5C]" aria-hidden="true" />
                          <span>{p.accountEmail}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                          <span>Chưa cấp tài khoản</span>
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewing(p)}
                          title="Xem chi tiết"
                          aria-label={`Xem chi tiết nhiếp ảnh gia ${p.fullName}`}
                          className="w-11 h-11 rounded-xl border border-[#D9DFC8] bg-white text-[#263825] hover:bg-[#E5E8CE]/70 hover:border-[#789575] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                        >
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openAccountModal(p)}
                          title={
                            p.accountEmail
                              ? "Đổi tài khoản đăng nhập"
                              : "Cấp tài khoản đăng nhập"
                          }
                          aria-label={`${
                            p.accountEmail ? "Đổi" : "Cấp"
                          } tài khoản cho ${p.fullName}`}
                          className="w-11 h-11 rounded-xl border border-[#789575] bg-[#F4F6EC] text-[#263825] hover:bg-[#E5E8CE] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                        >
                          <KeyRound className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="Chỉnh sửa"
                          aria-label={`Chỉnh sửa nhiếp ảnh gia ${p.fullName}`}
                          className="w-11 h-11 rounded-xl border border-[#D9DFC8] bg-white text-[#1C261B] hover:bg-[#F4F6EC] hover:border-[#789575] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          title="Xóa"
                          aria-label={`Xóa nhiếp ảnh gia ${p.fullName}`}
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

      {/* Quản lý lịch nghỉ phép */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#D9DFC8] shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#D9DFC8]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
              <CalendarOff className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1C261B]">
                Lịch Nghỉ Phép Của Nhiếp Ảnh Gia
              </h2>
              <p className="text-xs text-[#51614F]">
                Hệ thống tự động khóa phân công lịch chụp vào ngày nhiếp ảnh gia nghỉ phép.
              </p>
            </div>
          </div>

          <select
            value={leaveFilterPhotogId}
            onChange={(e) => setLeaveFilterPhotogId(e.target.value)}
            aria-label="Lọc lịch nghỉ theo nhiếp ảnh gia"
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 cursor-pointer"
          >
            <option value="ALL">Tất cả lịch nghỉ ({leaves.length})</option>
            {photographers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>
        </div>

        <form
          onSubmit={handleAddLeave}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl bg-[#F7F8F3] border border-[#D9DFC8]"
        >
          <div>
            <label
              htmlFor="leave-photographer"
              className="block text-xs font-semibold text-[#1C261B] mb-1"
            >
              Nhiếp ảnh gia
            </label>
            <select
              id="leave-photographer"
              value={leavePhotogId}
              onChange={(e) => setLeavePhotogId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] bg-white text-sm text-[#1C261B] focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
            >
              {photographers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="leave-date"
              className="block text-xs font-semibold text-[#1C261B] mb-1"
            >
              Ngày nghỉ <span className="text-red-600">*</span>
            </label>
            <input
              id="leave-date"
              type="date"
              required
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] bg-white text-sm text-[#1C261B] tabular-nums focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
            />
          </div>
          <div>
            <label
              htmlFor="leave-reason"
              className="block text-xs font-semibold text-[#1C261B] mb-1"
            >
              Lý do nghỉ (tuỳ chọn)
            </label>
            <input
              id="leave-reason"
              type="text"
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              placeholder="VD: Bận việc gia đình"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D9DFC8] bg-white text-sm text-[#1C261B] placeholder:text-[#51614F] focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={isAddingLeave}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
            >
              {isAddingLeave ? "Đang lưu..." : "+ Đăng ký nghỉ"}
            </button>
          </div>
        </form>

        <div className="divide-y divide-[#D9DFC8]/70">
          {filteredLeaves.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#51614F]">
              Hiện chưa có lịch nghỉ phép nào được đăng ký.
            </p>
          ) : (
            filteredLeaves.map((l) => (
              <div
                key={l.id}
                className="py-3 px-2 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F7F8F3] rounded-xl transition-colors"
              >
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold text-[#1C261B]">{l.photographerName}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-semibold tabular-nums">
                    {l.date}
                  </span>
                  <span className="text-xs text-[#51614F]">
                    {l.reason || "Nghỉ phép"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteLeave(l.id)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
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
          className="fixed inset-0 z-50 bg-[#1C261B]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photographer-detail-modal-title"
          onClick={() => setViewing(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#D9DFC8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 bg-[#F4F6EC] border-b border-[#D9DFC8] flex items-center gap-4 relative shrink-0">
              {viewing.avatarUrl ? (
                <img
                  src={viewing.avatarUrl}
                  alt={viewing.fullName}
                  className="w-20 h-20 rounded-2xl object-cover object-top border border-[#D9DFC8] shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-white border border-[#D9DFC8] flex items-center justify-center text-[#5F7B5C] shrink-0">
                  <Camera className="w-8 h-8" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0 pr-12">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5F7B5C]">
                  Hồ Sơ Nhiếp Ảnh Gia
                </p>
                <h3
                  id="photographer-detail-modal-title"
                  className="font-serif text-2xl font-bold text-[#1C261B] truncate"
                >
                  {viewing.fullName}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                  <span className="px-2.5 py-0.5 rounded-full font-semibold bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8]">
                    {viewing.specialty || "Đa phong cách"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#51614F] font-semibold tabular-nums">
                    <Award className="w-3.5 h-3.5 text-[#5F7B5C]" aria-hidden="true" />
                    {viewing.experienceYears} năm kinh nghiệm
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewing(null)}
                aria-label="Đóng hộp thoại chi tiết"
                className="absolute top-4 right-4 w-11 h-11 rounded-xl bg-white text-[#1C261B] hover:bg-[#E5E8CE]/60 border border-[#D9DFC8] inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="p-4 rounded-xl bg-[#F7F8F3] border border-[#D9DFC8] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="block text-[#51614F]">
                    Tài khoản đăng nhập Cổng Thợ Chụp
                  </span>
                  {viewing.accountEmail ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#263825] mt-1">
                      <CheckCircle2 className="w-4 h-4 text-[#5F7B5C]" aria-hidden="true" />
                      {viewing.accountEmail}
                    </span>
                  ) : (
                    <span className="block font-semibold text-amber-800 mt-1">
                      Chưa được cấp tài khoản
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewing;
                    setViewing(null);
                    openAccountModal(target);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#789575] bg-white text-[#263825] hover:bg-[#E5E8CE]/60 font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>{viewing.accountEmail ? "Đổi tài khoản" : "Cấp tài khoản"}</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#F7F8F3] border border-[#D9DFC8] text-sm text-[#1C261B] leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto">
                {viewing.bio || "Chưa có đoạn giới thiệu cho nhiếp ảnh gia này."}
              </div>

              {viewingLeaves.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#1C261B]">
                    Ngày nghỉ phép đã đăng ký ({viewingLeaves.length}):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {viewingLeaves.map((l) => (
                      <span
                        key={l.id}
                        className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium tabular-nums"
                      >
                        {l.date}
                        {l.reason ? ` · ${l.reason}` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#D9DFC8]">
                <a
                  href="/nhiep-anh-gia"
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

      {/* Modal cấp tài khoản */}
      {accountTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#1C261B]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photographer-account-modal-title"
          onClick={() => setAccountTarget(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-[#D9DFC8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center px-6 py-4 bg-[#F7F8F3] border-b border-[#D9DFC8]">
              <div>
                <h3
                  id="photographer-account-modal-title"
                  className="font-serif text-xl font-bold text-[#1C261B]"
                >
                  Cấp Tài Khoản Nhiếp Ảnh Gia
                </h3>
                <p className="text-xs text-[#51614F] mt-0.5">{accountTarget.fullName}</p>
              </div>
              <button
                type="button"
                onClick={() => setAccountTarget(null)}
                aria-label="Đóng hộp thoại cấp tài khoản"
                className="w-11 h-11 rounded-xl border border-[#D9DFC8] bg-white text-[#1C261B] hover:bg-[#F4F6EC] inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] text-xs text-[#263825] leading-relaxed">
                Tài khoản có vai trò <strong>PHOTOGRAPHER</strong>, chỉ được xem lịch chụp
                của chính mình, tải ảnh gốc/hậu kỳ và tự đăng ký nghỉ phép.
              </div>

              <form onSubmit={handleSaveAccount} className="space-y-4">
                <div>
                  <label
                    htmlFor="photographer-account-email"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Email đăng nhập <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="photographer-account-email"
                    type="email"
                    required
                    value={accountEmail}
                    onChange={(e) => setAccountEmail(e.target.value)}
                    placeholder="thoanh@bostudio.vn"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                </div>
                <div>
                  <label
                    htmlFor="photographer-account-password"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    {accountTarget.accountEmail
                      ? "Mật khẩu mới"
                      : "Mật khẩu đăng nhập"}{" "}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="photographer-account-password"
                    type="password"
                    required
                    minLength={6}
                    value={accountPassword}
                    onChange={(e) => setAccountPassword(e.target.value)}
                    placeholder="Ít nhất 6 ký tự"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                </div>
                <div className="flex justify-end gap-2.5 pt-3 border-t border-[#D9DFC8]">
                  <button
                    type="button"
                    onClick={() => setAccountTarget(null)}
                    className="min-h-[44px] px-5 py-2 rounded-xl border border-[#D9DFC8] bg-white hover:bg-[#F4F6EC] text-[#1C261B] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                  >
                    Huỷ
                  </button>
                  <button
                    type="submit"
                    disabled={savingAccount}
                    className="min-h-[44px] px-6 py-2 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
                  >
                    {savingAccount ? "Đang lưu..." : "Lưu tài khoản"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal thêm / sửa hồ sơ */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C261B]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photographer-form-modal-title"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#D9DFC8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center px-6 py-4 bg-[#F7F8F3] border-b border-[#D9DFC8]">
              <div>
                <h3
                  id="photographer-form-modal-title"
                  className="font-serif text-xl font-bold text-[#1C261B]"
                >
                  {editing ? "Chỉnh Sửa Nhiếp Ảnh Gia" : "Thêm Nhiếp Ảnh Gia Mới"}
                </h3>
                <p className="text-xs text-[#51614F] mt-0.5">
                  Cập nhật thông tin hồ sơ hiển thị cho khách hàng khi chọn thợ chụp.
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
                  htmlFor="photographer-fullname"
                  className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                >
                  Họ và tên <span className="text-red-600">*</span>
                </label>
                <input
                  id="photographer-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Nguyễn Minh Khôi"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="photographer-specialty"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Sở trường <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="photographer-specialty"
                    type="text"
                    required
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="VD: Chân dung & Nàng thơ"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                </div>
                <div>
                  <label
                    htmlFor="photographer-exp"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Số năm kinh nghiệm
                  </label>
                  <input
                    id="photographer-exp"
                    type="number"
                    min={1}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    placeholder="2"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] tabular-nums focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="photographer-bio"
                  className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                >
                  Giới thiệu ngắn
                </label>
                <textarea
                  id="photographer-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Phong cách chụp, thế mạnh hướng dẫn tạo dáng..."
                  className="w-full p-3.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#1C261B] mb-1.5">
                  Ảnh đại diện <span className="text-red-600">*</span>
                </span>
                <div className="flex items-center gap-3.5 p-3 rounded-xl border border-dashed border-[#789575] bg-[#F4F6EC]">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Xem trước ảnh đại diện"
                      className="w-16 h-16 rounded-full object-cover object-top border border-[#D9DFC8] shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-white border border-[#D9DFC8] flex items-center justify-center text-[#5F7B5C] shrink-0">
                      <Camera className="w-6 h-6" aria-hidden="true" />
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
                      Ảnh chân dung rõ mặt, định dạng JPG/PNG/WebP.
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
                  {isSaving ? "Đang lưu..." : "Lưu hồ sơ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
