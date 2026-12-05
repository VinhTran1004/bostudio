import { useEffect, useState, useCallback, useMemo } from "react";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import PaginationBar from "../../components/common/PaginationBar";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  Users,
  Shield,
  ShoppingBag,
  Wallet,
  RotateCcw,
} from "lucide-react";

const PAGE_SIZE = 10;

const ROLE_CONFIG = {
  ADMIN: {
    label: "Quản trị viên",
    cls: "bg-amber-50 text-amber-900 border border-amber-200",
  },
  PHOTOGRAPHER: {
    label: "Nhiếp ảnh gia",
    cls: "bg-sky-50 text-sky-900 border border-sky-200",
  },
  CUSTOMER: {
    label: "Khách hàng",
    cls: "bg-[#E5E8CE] text-[#263825] border border-[#C6D2B8]",
  },
};

const ROLE_FILTERS = [
  { id: "ALL", label: "Tất cả vai trò" },
  { id: "CUSTOMER", label: "Khách hàng" },
  { id: "PHOTOGRAPHER", label: "Nhiếp ảnh gia" },
  { id: "ADMIN", label: "Quản trị viên" },
];

export default function AdminCustomersPage() {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [searchText, setSearchText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await axiosClient.get("/api/admin/customers", {
        params: {
          page,
          limit: PAGE_SIZE,
          role: roleFilter !== "ALL" ? roleFilter : undefined,
          q: searchText.trim() || undefined,
        },
      });
      setUsers(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
    } finally {
      setIsLoading(false);
    }
  }, [page, roleFilter, searchText]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    setPage(1);
  }, [roleFilter, searchText]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const filteredUsers = users;

  const hasActiveFilter = roleFilter !== "ALL" || searchText.trim() !== "";

  const resetFilters = () => {
    setRoleFilter("ALL");
    setSearchText("");
  };

  const pageStats = useMemo(() => {
    const totalBookingsOnPage = users.reduce(
      (sum, u) => sum + Number(u.bookingsCount || 0),
      0
    );
    const totalSpentOnPage = users.reduce(
      (sum, u) => sum + Number(u.totalSpent || 0),
      0
    );
    return { totalBookingsOnPage, totalSpentOnPage };
  }, [users]);

  const openCreate = () => {
    setEditing(null);
    setFullName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setIsOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setFullName(u.fullName);
    setEmail(u.email);
    setPhone(u.phone || "");
    setPassword("");
    setIsOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editing) {
        await axiosClient.put(`/api/admin/customers/${editing.id}`, {
          fullName,
          phone,
        });
      } else {
        await axiosClient.post("/api/admin/customers", {
          fullName,
          email,
          phone,
          password,
        });
      }
      setIsOpen(false);
      fetchUsers();
    } catch (err) {
      alert(err?.response?.data?.error || "Thao tác thất bại.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (u) => {
    if (!confirm(`Xác nhận xóa tài khoản "${u.fullName}"?`)) return;
    try {
      await axiosClient.delete(`/api/admin/customers/${u.id}`);
      fetchUsers();
    } catch (err) {
      alert(err?.response?.data?.error || "Không thể xóa.");
    }
  };

  const getInitials = (name) => {
    const parts = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return "B";
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  return (
    <div className="space-y-6 animate-fade-in text-[#1C261B]">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-[#D9DFC8] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E5E8CE] text-[#263825] text-xs font-semibold tracking-wide">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              Quản Lý Tài Khoản
            </span>
            <h1
              className="text-2xl sm:text-3xl font-bold text-[#1C261B] tracking-tight"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Danh Sách Người Dùng
            </h1>
            <p className="text-sm text-[#51614F]">
              Theo dõi tài khoản khách hàng, nhiếp ảnh gia, quản trị viên cùng lịch sử đặt lịch và chi tiêu.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-sm font-semibold shadow-xs transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Thêm người dùng</span>
          </button>
        </div>

        {/* Summary Metric Chips */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E5E8CE] text-[#263825] text-xs font-semibold">
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tổng tài khoản:</span>
            <span className="font-bold tabular-nums">{pagination.total}</span>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] text-xs font-medium">
            <ShoppingBag className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
            <span className="text-[#51614F]">Đơn trên trang này:</span>
            <span className="font-bold text-[#263825] tabular-nums">
              {pageStats.totalBookingsOnPage}
            </span>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] text-xs font-medium">
            <Wallet className="w-4 h-4 text-[#5F7B5C] shrink-0" aria-hidden="true" />
            <span className="text-[#51614F]">Chi tiêu trang này:</span>
            <span className="font-bold text-[#263825] tabular-nums">
              {formatVND(pageStats.totalSpentOnPage)}
            </span>
          </div>
        </div>
      </div>

      {/* Bộ lọc theo vai trò & tìm kiếm */}
      <div className="bg-white rounded-2xl p-4 border border-[#D9DFC8] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo vai trò">
          {ROLE_FILTERS.map((rf) => {
            const active = roleFilter === rf.id;
            return (
              <button
                key={rf.id}
                type="button"
                onClick={() => setRoleFilter(rf.id)}
                aria-pressed={active}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
                  active
                    ? "bg-[#E5E8CE] text-[#263825] border border-[#789575] shadow-2xs"
                    : "bg-[#F4F6EC] border border-[#D9DFC8] text-[#51614F] hover:text-[#1C261B] hover:border-[#789575]"
                }`}
              >
                {rf.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 sm:flex-initial justify-end">
          <div className="relative min-w-[220px] flex-1 sm:flex-initial sm:w-72">
            <Search
              className="w-4 h-4 text-[#51614F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm theo tên, email, SĐT..."
              aria-label="Tìm kiếm người dùng"
              className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl border border-[#D9DFC8] text-sm bg-[#F4F6EC] text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25 transition-colors"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#51614F] hover:bg-[#E5E8CE]/70 hover:text-[#1C261B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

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
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-[#D9DFC8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F6EC] border-b border-[#D9DFC8] text-xs font-semibold uppercase tracking-wider text-[#51614F] whitespace-nowrap">
              <tr>
                <th className="py-3.5 px-5">Họ Tên &amp; Email</th>
                <th className="py-3.5 px-5">Số Điện Thoại</th>
                <th className="py-3.5 px-5">Vai Trò</th>
                <th className="py-3.5 px-5">Số Đơn</th>
                <th className="py-3.5 px-5">Tổng Chi Tiêu</th>
                <th className="py-3.5 px-5 text-right">Hành Động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9DFC8]/70">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#F4F6EC]" />
                        <div className="space-y-2">
                          <div className="h-4 w-36 rounded bg-[#F4F6EC]" />
                          <div className="h-3 w-44 rounded bg-[#F4F6EC]" />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-24 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-6 w-24 rounded-full bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-10 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-4 w-24 rounded bg-[#F4F6EC]" />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="h-10 w-24 rounded-xl bg-[#F4F6EC] ml-auto" />
                    </td>
                  </tr>
                ))
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 px-6 text-center">
                    <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center mb-3">
                      <Users className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-[#1C261B]">
                      Không tìm thấy người dùng nào phù hợp
                    </p>
                    <p className="text-xs text-[#51614F] mt-1">
                      Thử thay đổi từ khóa tìm kiếm hoặc chuyển bộ lọc vai trò.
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
                filteredUsers.map((u) => {
                  const roleCfg = ROLE_CONFIG[u.role] || ROLE_CONFIG.CUSTOMER;
                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-[#F7F8F3] transition-colors duration-150"
                    >
                      <td className="py-4 px-5 min-w-[220px]">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-xl bg-[#E5E8CE] text-[#263825] border border-[#D9DFC8] flex items-center justify-center text-xs font-bold shrink-0"
                            aria-hidden="true"
                          >
                            {getInitials(u.fullName)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[#1C261B] truncate">
                              {u.fullName}
                            </p>
                            <p className="text-xs text-[#51614F] truncate">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap text-[#1C261B] tabular-nums">
                        {u.phone || <span className="text-[#51614F]">—</span>}
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${roleCfg.cls}`}
                        >
                          {u.role === "ADMIN" && (
                            <Shield className="w-3 h-3" aria-hidden="true" />
                          )}
                          {roleCfg.label}
                        </span>
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className="inline-flex items-center justify-center min-w-[32px] px-2.5 py-1 rounded-lg bg-[#F4F6EC] border border-[#D9DFC8] text-xs font-bold text-[#263825] tabular-nums">
                          {u.bookingsCount}
                        </span>
                      </td>
                      <td className="py-4 px-5 font-bold text-[#263825] whitespace-nowrap tabular-nums">
                        {formatVND(u.totalSpent)}
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        {u.role !== "ADMIN" ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              title="Chỉnh sửa"
                              aria-label={`Chỉnh sửa tài khoản ${u.fullName}`}
                              className="w-11 h-11 rounded-xl border border-[#D9DFC8] bg-white text-[#1C261B] hover:bg-[#F4F6EC] hover:border-[#789575] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(u)}
                              title="Xóa tài khoản"
                              aria-label={`Xóa tài khoản ${u.fullName}`}
                              className="w-11 h-11 rounded-xl border border-red-200 bg-white text-red-700 hover:bg-red-50 hover:border-red-300 inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-[#51614F]">
                            Được bảo vệ
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-[#D9DFC8] bg-[#F7F8F3]/60">
          <PaginationBar
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="người dùng"
          />
        </div>
      </div>

      {/* Create / Edit Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C261B]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-form-modal-title"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-[#D9DFC8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center px-6 py-4 bg-[#F7F8F3] border-b border-[#D9DFC8]">
              <div>
                <h3
                  id="customer-form-modal-title"
                  className="font-serif text-xl font-bold text-[#1C261B]"
                >
                  {editing ? "Chỉnh Sửa Người Dùng" : "Thêm Người Dùng Mới"}
                </h3>
                <p className="text-xs text-[#51614F] mt-0.5">
                  {editing
                    ? "Cập nhật họ tên và số điện thoại liên hệ."
                    : "Tạo nhanh tài khoản khách hàng mới trên hệ thống."}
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

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label
                  htmlFor="customer-fullname"
                  className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                >
                  Họ và tên <span className="text-red-600">*</span>
                </label>
                <input
                  id="customer-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Trần Thanh Hà"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                />
              </div>

              {!editing && (
                <div>
                  <label
                    htmlFor="customer-email"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Email <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="customer-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="khachhang@email.com"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="customer-phone"
                  className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                >
                  Số điện thoại
                </label>
                <input
                  id="customer-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0901 234 567"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] tabular-nums focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                />
              </div>

              {!editing && (
                <div>
                  <label
                    htmlFor="customer-password"
                    className="block text-xs font-semibold text-[#1C261B] mb-1.5"
                  >
                    Mật khẩu
                  </label>
                  <input
                    id="customer-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Để trống nếu dùng mặc định: 123456789"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D9DFC8] bg-[#F7F8F3] text-sm text-[#1C261B] placeholder:text-[#51614F] focus:bg-white focus:outline-none focus:border-[#789575] focus:ring-2 focus:ring-[#789575]/25"
                  />
                  <p className="text-[11px] text-[#51614F] mt-1">
                    Nếu bỏ trống, mật khẩu mặc định sẽ là 123456789.
                  </p>
                </div>
              )}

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
                  disabled={isSaving}
                  className="min-h-[44px] px-6 py-2 rounded-xl bg-[#789575] hover:bg-[#5F7B5C] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
                >
                  {isSaving ? "Đang lưu..." : "Lưu người dùng"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
