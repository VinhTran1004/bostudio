import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { formatVND } from "../../utils/format";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Clock,
  MapPin,
  Home,
  CalendarOff,
  X,
  ImageIcon,
  UserCheck,
  BadgeCheck,
  User,
} from "lucide-react";

const TIME_SLOTS = [
  "08:30 - 10:30",
  "10:30 - 12:30",
  "13:30 - 15:30",
  "15:30 - 17:30",
  "18:00 - 20:00",
];

const WEEKDAY_LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function toDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function normalizeDateKey(val) {
  if (!val) return "";
  if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}/.test(val)) {
    return val.slice(0, 10);
  }
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return toDateKey(d);
}

function getMonday(dateObj) {
  const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  const day = d.getDay(); // 0 = Sun, 1 = Mon ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function isOutdoorConcept(location) {
  if (!location) return false;
  const s = String(location).toLowerCase();
  return s.includes("ngoại cảnh") || s.includes("ngoai canh") || s.includes("outdoor");
}

export default function BookingCalendarView({
  bookings = [],
  leaves = [],
  statusMap = {},
  photographerFilter = "ALL",
  onConfirmDeposit,
  onConfirmFullPayment,
  onTransition,
  onOpenChangePhotographer,
  albumLinkPrefix = "/admin/albums",
  hideFinancials = false,
}) {
  const [calendarMode, setCalendarMode] = useState("week"); // "week" | "month"
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedBooking, setSelectedBooking] = useState(null);

  const todayKey = toDateKey(new Date());

  // Lọc ngày nghỉ theo bộ lọc thợ chụp hiện tại
  const filteredLeaves = useMemo(() => {
    return leaves.filter((l) => photographerFilter === "ALL" || l.photographerId === photographerFilter);
  }, [leaves, photographerFilter]);

  // Gom lịch chụp theo dateKey
  const bookingsByDate = useMemo(() => {
    const map = {};
    for (const b of bookings) {
      const key = normalizeDateKey(b.bookingDate);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(b);
    }
    return map;
  }, [bookings]);

  // Gom ngày nghỉ phép theo dateKey
  const leavesByDate = useMemo(() => {
    const map = {};
    for (const l of filteredLeaves) {
      const key = normalizeDateKey(l.date);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(l);
    }
    return map;
  }, [filteredLeaves]);

  // Tính 7 ngày của tuần hiện tại
  const weekDays = useMemo(() => {
    const monday = getMonday(cursorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  // Tính lưới ngày của tháng hiện tại (bắt đầu từ Thứ 2, kết thúc Chủ Nhật)
  const monthDays = useMemo(() => {
    const firstOfMonth = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
    const lastOfMonth = new Date(cursorDate.getFullYear(), cursorDate.getMonth() + 1, 0);
    const start = getMonday(firstOfMonth);
    const days = [];
    const cur = new Date(start);
    while (cur <= lastOfMonth || days.length % 7 !== 0) {
      days.push(new Date(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  }, [cursorDate]);

  const handleNavigate = (dir) => {
    const next = new Date(cursorDate);
    if (calendarMode === "week") {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setMonth(next.getMonth() + dir);
    }
    setCursorDate(next);
  };

  const handleToday = () => setCursorDate(new Date());

  const rangeTitle = useMemo(() => {
    if (calendarMode === "week") {
      const first = weekDays[0];
      const last = weekDays[6];
      return `Tuần ${first.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })} – ${last.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })}`;
    }
    return `Tháng ${cursorDate.getMonth() + 1} / ${cursorDate.getFullYear()}`;
  }, [calendarMode, weekDays, cursorDate]);

  // Đếm tổng số ca trong khung thời gian đang xem
  const visibleCount = useMemo(() => {
    const keys = new Set((calendarMode === "week" ? weekDays : monthDays).map(toDateKey));
    let total = 0;
    for (const k of keys) {
      total += (bookingsByDate[k] || []).filter((b) => b.status !== "DA_HUY").length;
    }
    return total;
  }, [calendarMode, weekDays, monthDays, bookingsByDate]);

  const getCardStyle = (b) => {
    if (b.status === "DA_HUY") {
      return "bg-neutral-100 border-neutral-200 text-neutral-400 line-through opacity-70";
    }
    if (isOutdoorConcept(b.conceptLocation)) {
      return "bg-[#E07A5F]/12 border-[#E07A5F]/40 text-[#1E231D] hover:bg-[#E07A5F]/20";
    }
    return "bg-[#8B9E7B]/15 border-[#8B9E7B]/45 text-[#1E231D] hover:bg-[#8B9E7B]/25";
  };

  return (
    <div className="space-y-4">
      {/* Thanh điều khiển Lịch */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#DDD8CC] shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNavigate(-1)}
            className="w-9 h-9 rounded-full border border-[#DDD8CC] bg-[#FAF9F5] hover:bg-[#F4F1EA] flex items-center justify-center text-[#1E231D] cursor-pointer"
            title={calendarMode === "week" ? "Tuần trước" : "Tháng trước"}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToday}
            className="px-4 py-2 rounded-full border border-[#3E5C3B] text-[#3E5C3B] hover:bg-[#3E5C3B] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Hôm nay
          </button>
          <button
            type="button"
            onClick={() => handleNavigate(1)}
            className="w-9 h-9 rounded-full border border-[#DDD8CC] bg-[#FAF9F5] hover:bg-[#F4F1EA] flex items-center justify-center text-[#1E231D] cursor-pointer"
            title={calendarMode === "week" ? "Tuần sau" : "Tháng sau"}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="ml-2">
            <h2 className="font-serif text-lg sm:text-xl font-bold text-[#1E231D] leading-tight">
              {rangeTitle}
            </h2>
            <p className="text-[11px] text-[#8C9488]">
              {visibleCount} ca chụp hoạt động trong {calendarMode === "week" ? "tuần này" : "tháng này"}
            </p>
          </div>
        </div>

        {/* Chuyển Tuần / Tháng */}
        <div className="inline-flex items-center p-1 rounded-full bg-[#F4F1EA] border border-[#DDD8CC]">
          <button
            type="button"
            onClick={() => setCalendarMode("week")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              calendarMode === "week" ? "bg-[#3E5C3B] text-white shadow-sm" : "text-[#4F564D] hover:text-[#1E231D]"
            }`}
          >
            Theo Tuần
          </button>
          <button
            type="button"
            onClick={() => setCalendarMode("month")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              calendarMode === "month" ? "bg-[#3E5C3B] text-white shadow-sm" : "text-[#4F564D] hover:text-[#1E231D]"
            }`}
          >
            Theo Tháng
          </button>
        </div>
      </div>

      {/* Chú giải màu sắc */}
      <div className="flex flex-wrap items-center gap-4 px-2 text-xs text-[#4F564D]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-[#8B9E7B]/35 border border-[#8B9E7B]" />
          <span>Chụp tại Studio</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-[#E07A5F]/25 border border-[#E07A5F]" />
          <span>Chụp Ngoại cảnh (có đệm di chuyển)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-rose-100 border border-rose-300" />
          <span>Thợ ảnh nghỉ phép</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-neutral-200 border border-neutral-300" />
          <span>Đơn đã hủy</span>
        </span>
      </div>

      {/* CHẾ ĐỘ XEM THEO TUẦN (Lưới 5 khung giờ x 7 ngày) */}
      {calendarMode === "week" ? (
        <div className="bg-white rounded-3xl border border-[#DDD8CC] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse table-fixed">
              <thead>
                <tr className="bg-[#FAF9F5] border-b border-[#DDD8CC]">
                  <th className="w-32 py-3.5 px-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#8C9488] border-r border-[#DDD8CC]">
                    Khung giờ
                  </th>
                  {weekDays.map((day, idx) => {
                    const key = toDateKey(day);
                    const isToday = key === todayKey;
                    const dayLeaves = leavesByDate[key] || [];
                    return (
                      <th
                        key={key}
                        className={`py-3 px-2 text-center border-r last:border-r-0 border-[#DDD8CC] align-top ${
                          isToday ? "bg-[#3E5C3B]/8" : ""
                        }`}
                      >
                        <div className="text-[11px] font-semibold uppercase text-[#8C9488]">
                          {WEEKDAY_LABELS[idx]}
                        </div>
                        <div
                          className={`inline-flex items-center justify-center mt-1 px-2.5 py-0.5 rounded-full text-sm font-bold ${
                            isToday ? "bg-[#3E5C3B] text-white" : "text-[#1E231D]"
                          }`}
                        >
                          {day.getDate()}/{day.getMonth() + 1}
                        </div>
                        {dayLeaves.length > 0 && (
                          <div className="mt-1.5 space-y-1">
                            {dayLeaves.map((lv) => (
                              <div
                                key={lv.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-semibold max-w-full truncate"
                                title={`Nghỉ phép: ${lv.photographerName}${lv.reason ? ` (${lv.reason})` : ""}`}
                              >
                                <CalendarOff className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{lv.photographerName}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDD8CC]">
                {TIME_SLOTS.map((slot) => (
                  <tr key={slot} className="align-top">
                    <td className="py-3 px-3 bg-[#FAF9F5]/70 border-r border-[#DDD8CC] text-xs font-semibold text-[#3E5C3B] whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#8B9E7B] shrink-0" />
                        <span>{slot}</span>
                      </div>
                    </td>
                    {weekDays.map((day) => {
                      const key = toDateKey(day);
                      const isToday = key === todayKey;
                      const slotBookings = (bookingsByDate[key] || []).filter((b) => b.timeSlot === slot);
                      return (
                        <td
                          key={`${key}-${slot}`}
                          className={`p-2 border-r last:border-r-0 border-[#DDD8CC]/70 min-h-[88px] ${
                            isToday ? "bg-[#3E5C3B]/[0.02]" : ""
                          }`}
                        >
                          <div className="space-y-1.5 min-h-[68px]">
                            {slotBookings.map((b) => {
                              const outdoor = isOutdoorConcept(b.conceptLocation);
                              const cfg = statusMap[b.status] || { label: b.status };
                              return (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() => setSelectedBooking(b)}
                                  className={`w-full text-left p-2 rounded-xl border transition-all cursor-pointer ${getCardStyle(
                                    b
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-1 mb-0.5">
                                    <span className="text-[11px] font-bold truncate">{b.customerName}</span>
                                    {outdoor ? (
                                      <MapPin className="w-3 h-3 text-[#E07A5F] shrink-0" title="Ngoại cảnh" />
                                    ) : (
                                      <Home className="w-3 h-3 text-[#3E5C3B] shrink-0" title="Tại Studio" />
                                    )}
                                  </div>
                                  <p className="text-[10px] text-[#4F564D] truncate">{b.serviceName}</p>
                                  <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
                                    <span className="font-semibold text-[#3E5C3B] truncate">
                                      {b.photographerName}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-white/80 text-[9px] font-semibold text-[#4F564D] shrink-0">
                                      {cfg.label.split("—")[0].trim()}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CHẾ ĐỘ XEM THEO THÁNG */
        <div className="bg-white rounded-3xl border border-[#DDD8CC] shadow-sm overflow-hidden">
          <div className="grid grid-cols-7 bg-[#FAF9F5] border-b border-[#DDD8CC]">
            {WEEKDAY_LABELS.map((w) => (
              <div
                key={w}
                className="py-3 text-center text-xs font-bold uppercase tracking-wider text-[#8C9488] border-r last:border-r-0 border-[#DDD8CC]"
              >
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#DDD8CC]/70">
            {monthDays.map((day) => {
              const key = toDateKey(day);
              const isCurrentMonth = day.getMonth() === cursorDate.getMonth();
              const isToday = key === todayKey;
              const dayBookings = bookingsByDate[key] || [];
              const dayLeaves = leavesByDate[key] || [];

              return (
                <div
                  key={key}
                  className={`min-h-[120px] p-2 flex flex-col gap-1.5 ${
                    !isCurrentMonth ? "bg-[#FAF9F5]/60 text-[#8C9488]" : isToday ? "bg-[#3E5C3B]/5" : "bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setCursorDate(day);
                        setCalendarMode("week");
                      }}
                      className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                        isToday
                          ? "bg-[#3E5C3B] text-white"
                          : "hover:bg-[#F4F1EA] text-[#1E231D]"
                      }`}
                      title="Xem chi tiết tuần của ngày này"
                    >
                      {day.getDate()}
                    </button>
                    {dayBookings.filter((b) => b.status !== "DA_HUY").length > 0 && (
                      <span className="text-[10px] font-semibold text-[#3E5C3B] bg-[#8B9E7B]/15 px-1.5 py-0.5 rounded-full">
                        {dayBookings.filter((b) => b.status !== "DA_HUY").length} ca
                      </span>
                    )}
                  </div>

                  {dayLeaves.map((lv) => (
                    <div
                      key={lv.id}
                      className="px-1.5 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-semibold truncate flex items-center gap-1"
                    >
                      <CalendarOff className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">Nghỉ: {lv.photographerName}</span>
                    </div>
                  ))}

                  <div className="space-y-1 flex-1">
                    {dayBookings.slice(0, 3).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBooking(b)}
                        className={`w-full text-left px-2 py-1 rounded-lg border text-[10px] truncate cursor-pointer ${getCardStyle(
                          b
                        )}`}
                      >
                        <span className="font-bold">{b.timeSlot.split(" ")[0]}</span> · {b.customerName}
                      </button>
                    ))}
                    {dayBookings.length > 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCursorDate(day);
                          setCalendarMode("week");
                        }}
                        className="text-[10px] font-semibold text-[#3E5C3B] hover:underline pl-1 cursor-pointer"
                      >
                        +{dayBookings.length - 3} ca khác...
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal chi tiết ca chụp khi bấm vào 1 thẻ trên lịch */}
      {selectedBooking && (() => {
        const b = bookings.find((item) => item.id === selectedBooking.id) || selectedBooking;
        const cfg = statusMap[b.status] || { label: b.status, cls: "bg-gray-100 text-gray-700 border-gray-200" };
        const outdoor = isOutdoorConcept(b.conceptLocation);
        const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status);
        const paidAmount = Number(b.paidAmount ?? (b.isFullyPaid ? b.totalPrice : isDeposited ? b.depositAmount : 0));
        const remainingAmount = Number(b.remainingAmount ?? Math.max(0, (b.totalPrice || 0) - paidAmount));
        const canConfirmFullPay = (!b.isFullyPaid || remainingAmount > 0) && isDeposited;

        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelectedBooking(null)}
          >
            <div
              className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-[#DDD8CC] space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#DDD8CC]">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] font-mono text-[#8C9488]">#{b.id.slice(0, 8).toUpperCase()}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.cls}`}>
                      {cfg.label}
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#1E231D]">{b.customerName}</h3>
                  <p className="text-xs text-[#4F564D]">{b.customerPhone || b.customerEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBooking(null)}
                  className="w-8 h-8 rounded-full hover:bg-[#F4F1EA] flex items-center justify-center text-[#4F564D] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC]">
                  <span className="text-[#8C9488] block mb-0.5">Ngày &amp; Khung giờ</span>
                  <div className="font-bold text-[#1E231D] flex items-center gap-1">
                    <CalendarDays className="w-3.5 h-3.5 text-[#3E5C3B]" />
                    <span>{new Date(b.bookingDate).toLocaleDateString("vi-VN")}</span>
                  </div>
                  <div className="text-[#4F564D] mt-0.5">{b.timeSlot}</div>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC]">
                  <span className="text-[#8C9488] block mb-0.5">Nhiếp ảnh gia</span>
                  <div className="font-bold text-[#1E231D] flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#3E5C3B]" />
                    <span>{b.photographerName}</span>
                  </div>
                  <div className="text-[#4F564D] mt-0.5">
                    {outdoor ? `Ngoại cảnh (${b.conceptLocation})` : "Tại Studio"}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC]">
                  <span className="text-[#8C9488] block mb-0.5">Gói chụp &amp; Concept</span>
                  <div className="font-bold text-[#1E231D]">{b.serviceName}</div>
                  <div className="text-[#3E5C3B] mt-0.5">{b.conceptName || "Tự do tại Studio"}</div>
                </div>

                {!hideFinancials && (
                  <div className="p-3 rounded-2xl bg-[#FAF9F5] border border-[#DDD8CC]">
                    <span className="text-[#8C9488] block mb-0.5">Thanh toán</span>
                    <div className="font-bold text-[#E07A5F]">{formatVND(b.totalPrice)}</div>
                    {b.isFullyPaid && remainingAmount === 0 ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold mt-0.5">
                        <BadgeCheck className="w-3.5 h-3.5" />Đã thanh toán 100%
                      </span>
                    ) : isDeposited ? (
                      <span className="text-[#4F564D] mt-0.5 block">
                        Đã thu: {formatVND(paidAmount)} · Thiếu: {formatVND(remainingAmount)}
                      </span>
                    ) : (
                      <span className="text-[#4F564D] mt-0.5 block">Cọc: {formatVND(b.depositAmount)}</span>
                    )}
                  </div>
                )}
              </div>

              {b.clientNote && (
                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 whitespace-pre-line">
                  <span className="font-bold block mb-0.5">Ghi chú:</span>
                  {b.clientNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#DDD8CC]">
                {!hideFinancials && b.status === "CHO_XAC_NHAN" && (
                  <button
                    type="button"
                    onClick={() => onConfirmDeposit?.(b.id)}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                  >
                    Duyệt cọc
                  </button>
                )}
                {b.status === "DA_COC" && (
                  <button
                    type="button"
                    onClick={() => onTransition?.(b.id, "DANG_CHUP")}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
                  >
                    Bắt đầu chụp
                  </button>
                )}
                {b.status === "DANG_CHUP" && (
                  <button
                    type="button"
                    onClick={() => onTransition?.(b.id, "CHO_DUYET_ANH")}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-[#E07A5F] hover:bg-[#C8644A] text-white cursor-pointer"
                  >
                    Chụp xong
                  </button>
                )}
                {!hideFinancials && canConfirmFullPay && (
                  <button
                    type="button"
                    onClick={() => onConfirmFullPayment?.(b)}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  >
                    Quyết toán 100%
                  </button>
                )}
                {!hideFinancials && b.status !== "HOAN_THANH" && b.status !== "DA_HUY" && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBooking(null);
                      onOpenChangePhotographer?.(b);
                    }}
                    className="px-4 py-2 rounded-full text-xs font-semibold border border-[#DDD8CC] text-[#1E231D] hover:bg-[#FAF9F5] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />Đổi thợ ảnh
                  </button>
                )}
                {b.hasAlbum && b.albumId && !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status) && (
                  <Link
                    to={`${albumLinkPrefix}/${b.albumId}`}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-[#3E5C3B] hover:bg-[#2F462D] text-white inline-flex items-center gap-1.5"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />Mở Album
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
