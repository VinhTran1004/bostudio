import { useEffect, useState, useCallback } from "react";
import axiosClient from "../../api/axiosClient";
import { formatVND } from "../../utils/format";
import PaginationBar from "../../components/common/PaginationBar";
import { Plus, Pencil, Trash2, X, Search } from "lucide-react";

const PAGE_SIZE = 10;

const ROLE_CONFIG = {
  ADMIN: { label: "Quản trị viên", cls: "bg-amber-100 text-amber-800 border border-amber-200" },
  PHOTOGRAPHER: { label: "Nhiếp ảnh gia", cls: "bg-blue-50 text-blue-700 border border-blue-200" },
  CUSTOMER: { label: "Khách hàng", cls: "bg-[#8B9E7B]/15 text-[#3E5C3B] border border-[#8B9E7B]/30" },
};

const ROLE_FILTERS = [
  { id: "ALL", label: "Tất cả vai trò" },
  { id: "CUSTOMER", label: "Khách hàng" },
  { id: "PHOTOGRAPHER", label: "Nhiếp ảnh gia" },
  { id: "ADMIN", label: "Quản trị viên" },
];

export default function AdminCustomersPage() {
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [searchText, setSearchText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });

  const fetchUsers = useCallback(async () => {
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
  }, [page, roleFilter, searchText]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    setPage(1);
  }, [roleFilter, searchText]);

  const filteredUsers = users;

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
    try {
      if (editing) {
        await axiosClient.put(`/api/admin/customers/${editing.id}`, { fullName, phone });
      } else {
        await axiosClient.post("/api/admin/customers", { fullName, email, phone, password });
      }
      setIsOpen(false);
      fetchUsers();
    } catch (err) {
      alert(err?.response?.data?.error || "Thao tác thất bại.");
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

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8B9E7B] mb-1">Quản Lý Tài Khoản</p>
          <h1 className="text-3xl font-bold text-[#1E231D]" style={{ fontFamily: "'Playfair Display', serif" }}>
            Danh Sách Người Dùng
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm người dùng</span>
        </button>
      </div>

      {/* Bộ lọc theo vai trò & tìm kiếm */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#DDD8CC] shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {ROLE_FILTERS.map((rf) => (
            <button
              key={rf.id}
              type="button"
              onClick={() => setRoleFilter(rf.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                roleFilter === rf.id
                  ? "bg-[#3E5C3B] text-white shadow-sm"
                  : "bg-[#FAF9F5] border border-[#DDD8CC] text-[#4F564D] hover:border-[#8B9E7B]"
              }`}
            >
              {rf.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:flex-initial sm:w-64">
          <Search className="w-4 h-4 text-[#8C9488] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm theo tên, email, SĐT..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-[#DDD8CC] text-xs bg-[#FAF9F5] focus:bg-white focus:outline-none focus:border-[#8B9E7B]"
          />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#DDD8CC] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF9F5] border-b border-[#DDD8CC] text-xs uppercase text-[#8C9488]">
              <tr>
                <th className="py-4 px-6">Họ Tên &amp; Email</th>
                <th className="py-4 px-6">Số Điện Thoại</th>
                <th className="py-4 px-6">Vai Trò</th>
                <th className="py-4 px-6">Số Đơn</th>
                <th className="py-4 px-6">Tổng Chi Tiêu</th>
                <th className="py-4 px-6 text-right">Hành Động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD8CC]/60">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#8C9488]">
                    Không tìm thấy người dùng nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const roleCfg = ROLE_CONFIG[u.role] || ROLE_CONFIG.CUSTOMER;
                  return (
                    <tr key={u.id} className="hover:bg-[#FAF9F5]">
                      <td className="py-4 px-6">
                        <p className="font-bold text-[#1E231D]">{u.fullName}</p>
                        <p className="text-xs text-[#8C9488]">{u.email}</p>
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap">{u.phone || "—"}</td>
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span className={`inline-block whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold ${roleCfg.cls}`}>
                          {roleCfg.label}
                        </span>
                      </td>
                      <td className="py-4 px-6 font-semibold">{u.bookingsCount}</td>
                      <td className="py-4 px-6 font-bold text-[#E07A5F] whitespace-nowrap">
                        {formatVND(u.totalSpent)}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        {u.role !== "ADMIN" && (
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              className="p-2 rounded-xl border border-[#DDD8CC] hover:bg-[#FAF9F5] cursor-pointer"
                              title="Chỉnh sửa"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(u)}
                              className="p-2 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 cursor-pointer"
                              title="Xóa tài khoản"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          itemLabel="người dùng"
        />
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setIsOpen(false)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center pb-3 border-b border-[#DDD8CC]">
              <h3 className="font-serif text-xl font-bold">{editing ? "Sửa Người Dùng" : "Thêm Người Dùng"}</h3>
              <button type="button" onClick={() => setIsOpen(false)} className="cursor-pointer">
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
              {!editing && (
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email *"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm"
                />
              )}
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Số điện thoại"
                className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm"
              />
              {!editing && (
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu (mặc định: 123456789)"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDD8CC] text-sm"
                />
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2 rounded-full border border-[#DDD8CC] text-sm cursor-pointer"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-full bg-[#E07A5F] hover:bg-[#C8644A] text-white text-sm font-semibold cursor-pointer"
                >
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
