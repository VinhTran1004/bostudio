import { useState, useMemo, useEffect } from "react";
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

  // Đóng modal chi tiết bằng phím Escape
  useEffect(() => {
    if (!selectedBooking) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setSelectedBooking(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedBooking]);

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
      return "bg-neutral-100 border-neutral-200 border-l-neutral-400 text-neutral-500 line-through opacity-75 hover:opacity-95";
    }
    if (isOutdoorConcept(b.conceptLocation)) {
      return "bg-[#FDF5F2] border-[#E8C5B8] border-l-[#C87A5B] text-[#1C261B] hover:bg-[#FAECE6] hover:border-[#C87A5B]";
    }
    return "bg-[#F4F6EC] border-[#D9DFC8] border-l-[#789575] text-[#1C261B] hover:bg-[#E5E8CE]/75 hover:border-[#789575]";
  };

  return (
    <div className="space-y-4">
      {/* Thanh điều khiển Lịch */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#D9DFC8] shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleNavigate(-1)}
              aria-label={calendarMode === "week" ? "Tuần trước" : "Tháng trước"}
              title={calendarMode === "week" ? "Tuần trước" : "Tháng trước"}
              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#D9DFC8] bg-[#F4F6EC] hover:bg-[#E5E8CE] text-[#263825] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="min-h-[44px] px-4 rounded-xl border border-[#789575]/60 bg-[#E5E8CE]/55 hover:bg-[#E5E8CE] text-[#263825] text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
            >
              Hôm nay
            </button>
            <button
              type="button"
              onClick={() => handleNavigate(1)}
              aria-label={calendarMode === "week" ? "Tuần sau" : "Tháng sau"}
              title={calendarMode === "week" ? "Tuần sau" : "Tháng sau"}
              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#D9DFC8] bg-[#F4F6EC] hover:bg-[#E5E8CE] text-[#263825] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] focus-visible:ring-offset-2"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="pl-1 sm:pl-2">
            <h2
              className="text-lg sm:text-xl font-bold text-[#1C261B] leading-tight tabular-nums"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {rangeTitle}
            </h2>
            <div className="mt-1 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E5E8CE] text-[#263825] text-[11px] font-semibold tabular-nums whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-[#789575]" aria-hidden="true" />
                {visibleCount} ca chụp hoạt động
              </span>
              <span className="text-xs text-[#51614F]">
                trong {calendarMode === "week" ? "tuần này" : "tháng này"}
              </span>
            </div>
          </div>
        </div>

        {/* Chuyển Tuần / Tháng */}
        <div
          role="tablist"
          aria-label="Chế độ xem lịch"
          className="inline-flex items-center p-1 rounded-xl bg-[#F4F6EC] border border-[#D9DFC8]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={calendarMode === "week"}
            onClick={() => setCalendarMode("week")}
            className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
              calendarMode === "week"
                ? "bg-[#E5E8CE] text-[#263825] border border-[#789575]/45 shadow-xs"
                : "text-[#51614F] hover:text-[#1C261B] border border-transparent"
            }`}
          >
            Theo Tuần
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={calendarMode === "month"}
            onClick={() => setCalendarMode("month")}
            className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
              calendarMode === "month"
                ? "bg-[#E5E8CE] text-[#263825] border border-[#789575]/45 shadow-xs"
                : "text-[#51614F] hover:text-[#1C261B] border border-transparent"
            }`}
          >
            Theo Tháng
          </button>
        </div>
      </div>

      {/* Chú giải màu sắc */}
      <div className="flex flex-wrap items-center gap-2.5 px-1 text-xs text-[#51614F]">
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#D9DFC8]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#789575]" aria-hidden="true" />
          <span className="font-medium text-[#1C261B]">Chụp tại Studio</span>
        </span>
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#D9DFC8]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C87A5B]" aria-hidden="true" />
          <span className="font-medium text-[#1C261B]">Chụp Ngoại cảnh (có đệm di chuyển)</span>
        </span>
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#D9DFC8]">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400" aria-hidden="true" />
          <span className="font-medium text-[#1C261B]">Thợ ảnh nghỉ phép</span>
        </span>
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#D9DFC8]">
          <span className="w-2.5 h-2.5 rounded-full bg-neutral-400" aria-hidden="true" />
          <span className="font-medium text-[#51614F]">Đơn đã hủy</span>
        </span>
      </div>

      {/* CHẾ ĐỘ XEM THEO TUẦN (Lưới 5 khung giờ x 7 ngày) */}
      {calendarMode === "week" ? (
        <div className="bg-white rounded-2xl border border-[#D9DFC8] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse table-fixed">
              <thead>
                <tr className="bg-[#F4F6EC] border-b border-[#D9DFC8]">
                  <th className="w-32 py-3.5 px-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#51614F] border-r border-[#D9DFC8]">
                    Khung giờ
                  </th>
                  {weekDays.map((day, idx) => {
                    const key = toDateKey(day);
                    const isToday = key === todayKey;
                    const dayLeaves = leavesByDate[key] || [];
                    const activeCount = (bookingsByDate[key] || []).filter((b) => b.status !== "DA_HUY").length;
                    return (
                      <th
                        key={key}
                        className={`py-3 px-2 text-center border-r last:border-r-0 border-[#D9DFC8] align-top transition-colors ${
                          isToday ? "bg-[#E5E8CE]/75" : ""
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span className={`text-[11px] font-bold uppercase ${isToday ? "text-[#263825]" : "text-[#51614F]"}`}>
                            {WEEKDAY_LABELS[idx]}
                          </span>
                          {activeCount > 0 && (
                            <span
                              className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#789575] text-white text-[10px] font-bold tabular-nums"
                              title={`${activeCount} ca chụp`}
                            >
                              {activeCount}
                            </span>
                          )}
                        </div>
                        <div
                          className={`inline-flex items-center justify-center mt-1 px-2.5 py-0.5 rounded-full text-sm font-bold tabular-nums ${
                            isToday ? "bg-[#263825] text-white shadow-xs" : "text-[#1C261B]"
                          }`}
                        >
                          {day.getDate()}/{day.getMonth() + 1}
                        </div>
                        {dayLeaves.length > 0 && (
                          <div className="mt-1.5 space-y-1">
                            {dayLeaves.map((lv) => (
                              <div
                                key={lv.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-semibold max-w-full truncate"
                                title={`Nghỉ phép: ${lv.photographerName}${lv.reason ? ` (${lv.reason})` : ""}`}
                              >
                                <CalendarOff className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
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
              <tbody className="divide-y divide-[#D9DFC8]">
                {TIME_SLOTS.map((slot) => (
                  <tr key={slot} className="align-top">
                    <td className="py-3.5 px-3 bg-[#F4F6EC]/70 border-r border-[#D9DFC8] text-xs font-semibold text-[#263825] whitespace-nowrap tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#789575] shrink-0" aria-hidden="true" />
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
                          className={`p-2 border-r last:border-r-0 border-[#D9DFC8]/75 min-h-[92px] ${
                            isToday ? "bg-[#E5E8CE]/25" : "bg-white"
                          }`}
                        >
                          <div className="space-y-1.5 min-h-[72px]">
                            {slotBookings.map((b) => {
                              const outdoor = isOutdoorConcept(b.conceptLocation);
                              const cfg = statusMap[b.status] || { label: b.status };
                              return (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() => setSelectedBooking(b)}
                                  className={`w-full text-left p-2.5 rounded-xl border border-l-4 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${getCardStyle(
                                    b
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-1 mb-0.5">
                                    <span className="text-xs font-bold text-[#1C261B] truncate">{b.customerName}</span>
                                    {outdoor ? (
                                      <MapPin className="w-3.5 h-3.5 text-[#C87A5B] shrink-0" title="Ngoại cảnh" aria-label="Ngoại cảnh" />
                                    ) : (
                                      <Home className="w-3.5 h-3.5 text-[#5F7B5C] shrink-0" title="Tại Studio" aria-label="Tại Studio" />
                                    )}
                                  </div>
                                  <p className="text-[11px] text-[#51614F] truncate">{b.serviceName}</p>
                                  <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
                                    <span className="font-semibold text-[#263825] truncate">
                                      {b.photographerName}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded-md bg-white/90 border border-[#D9DFC8] text-[10px] font-semibold text-[#263825] shrink-0 whitespace-nowrap">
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
        <div className="bg-white rounded-2xl border border-[#D9DFC8] shadow-xs overflow-hidden">
          <div className="grid grid-cols-7 bg-[#F4F6EC] border-b border-[#D9DFC8]">
            {WEEKDAY_LABELS.map((w) => (
              <div
                key={w}
                className="py-3 text-center text-xs font-bold uppercase tracking-wider text-[#51614F] border-r last:border-r-0 border-[#D9DFC8]"
              >
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#D9DFC8]/80">
            {monthDays.map((day) => {
              const key = toDateKey(day);
              const isCurrentMonth = day.getMonth() === cursorDate.getMonth();
              const isToday = key === todayKey;
              const dayBookings = bookingsByDate[key] || [];
              const activeDayBookings = dayBookings.filter((b) => b.status !== "DA_HUY");
              const dayLeaves = leavesByDate[key] || [];

              return (
                <div
                  key={key}
                  className={`min-h-[128px] p-2 flex flex-col gap-1.5 transition-colors ${
                    !isCurrentMonth
                      ? "bg-[#F7F8F3] text-[#51614F]/70"
                      : isToday
                      ? "bg-[#E5E8CE]/45"
                      : "bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCursorDate(day);
                        setCalendarMode("week");
                      }}
                      className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition-colors cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${
                        isToday
                          ? "bg-[#263825] text-white shadow-xs"
                          : isCurrentMonth
                          ? "hover:bg-[#E5E8CE] text-[#1C261B]"
                          : "hover:bg-[#E5E8CE]/60 text-[#51614F]"
                      }`}
                      title="Xem chi tiết tuần của ngày này"
                      aria-label={`Xem tuần chứa ngày ${day.getDate()} tháng ${day.getMonth() + 1}`}
                    >
                      {day.getDate()}
                    </button>
                    {activeDayBookings.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#263825] bg-[#E5E8CE] border border-[#789575]/35 px-2 py-0.5 rounded-full tabular-nums whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#789575]" aria-hidden="true" />
                        {activeDayBookings.length} ca
                      </span>
                    )}
                  </div>

                  {dayLeaves.map((lv) => (
                    <div
                      key={lv.id}
                      className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-semibold truncate flex items-center gap-1"
                      title={`Nghỉ phép: ${lv.photographerName}`}
                    >
                      <CalendarOff className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">Nghỉ: {lv.photographerName}</span>
                    </div>
                  ))}

                  <div className="space-y-1 flex-1">
                    {dayBookings.slice(0, 3).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBooking(b)}
                        className={`w-full text-left px-2 py-1.5 rounded-lg border border-l-[3px] text-[11px] truncate cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575] ${getCardStyle(
                          b
                        )}`}
                      >
                        <span className="font-bold tabular-nums">{b.timeSlot.split(" ")[0]}</span> · {b.customerName}
                      </button>
                    ))}
                    {dayBookings.length > 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCursorDate(day);
                          setCalendarMode("week");
                        }}
                        className="text-[11px] font-semibold text-[#263825] hover:text-[#5F7B5C] hover:underline pl-1 py-0.5 cursor-pointer"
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
        const cfg = statusMap[b.status] || { label: b.status, cls: "bg-neutral-100 text-neutral-700 border-neutral-200" };
        const outdoor = isOutdoorConcept(b.conceptLocation);
        const isDeposited = !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status);
        const paidAmount = Number(b.paidAmount ?? (b.isFullyPaid ? b.totalPrice : isDeposited ? b.depositAmount : 0));
        const remainingAmount = Number(b.remainingAmount ?? Math.max(0, (b.totalPrice || 0) - paidAmount));
        const canConfirmFullPay = (!b.isFullyPaid || remainingAmount > 0) && isDeposited;

        return (
          <div
            className="fixed inset-0 z-50 bg-[#1C261B]/55 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-booking-modal-title"
            onClick={() => setSelectedBooking(null)}
          >
            <div
              className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#D9DFC8]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-6 py-5 bg-[#F4F6EC] border-b border-[#D9DFC8] flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-[#D9DFC8] text-[11px] font-mono font-semibold text-[#263825] tabular-nums">
                      #{b.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${cfg.cls}`}>
                      {cfg.label}
                    </span>
                  </div>
                  <h3
                    id="calendar-booking-modal-title"
                    className="text-xl font-bold text-[#1C261B]"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {b.customerName}
                  </h3>
                  <p className="text-xs text-[#51614F] mt-0.5">{b.customerPhone || b.customerEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBooking(null)}
                  aria-label="Đóng chi tiết ca chụp"
                  className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[#E5E8CE] flex items-center justify-center text-[#263825] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[#F7F8F3] border border-[#D9DFC8]">
                    <span className="text-[#51614F] font-medium block mb-1">Ngày &amp; Khung giờ</span>
                    <div className="font-bold text-[#1C261B] flex items-center gap-1.5 tabular-nums">
                      <CalendarDays className="w-4 h-4 text-[#789575] shrink-0" aria-hidden="true" />
                      <span>{new Date(b.bookingDate).toLocaleDateString("vi-VN")}</span>
                    </div>
                    <div className="text-[#51614F] mt-1 font-medium tabular-nums">{b.timeSlot}</div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#F7F8F3] border border-[#D9DFC8]">
                    <span className="text-[#51614F] font-medium block mb-1">Nhiếp ảnh gia</span>
                    <div className="font-bold text-[#1C261B] flex items-center gap-1.5">
                      <User className="w-4 h-4 text-[#789575] shrink-0" aria-hidden="true" />
                      <span>{b.photographerName}</span>
                    </div>
                    <div className="text-[#51614F] mt-1">
                      {outdoor ? `Ngoại cảnh (${b.conceptLocation})` : "Tại Studio"}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#F7F8F3] border border-[#D9DFC8]">
                    <span className="text-[#51614F] font-medium block mb-1">Gói chụp &amp; Concept</span>
                    <div className="font-bold text-[#1C261B]">{b.serviceName}</div>
                    <div className="text-[#263825] font-medium mt-1">{b.conceptName || "Tự do tại Studio"}</div>
                  </div>

                  {!hideFinancials && (
                    <div className="p-3.5 rounded-2xl bg-[#F7F8F3] border border-[#D9DFC8]">
                      <span className="text-[#51614F] font-medium block mb-1">Thanh toán</span>
                      <div className="text-sm font-bold text-[#1C261B] tabular-nums">{formatVND(b.totalPrice)}</div>
                      {b.isFullyPaid && remainingAmount === 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold mt-1">
                          <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Đã thanh toán 100%
                        </span>
                      ) : isDeposited ? (
                        <span className="text-[#51614F] mt-1 block tabular-nums">
                          Đã thu: <strong className="text-[#1C261B]">{formatVND(paidAmount)}</strong> · Thiếu:{" "}
                          <strong className="text-amber-800">{formatVND(remainingAmount)}</strong>
                        </span>
                      ) : (
                        <span className="text-[#51614F] mt-1 block tabular-nums">
                          Cọc (30%): <strong className="text-[#1C261B]">{formatVND(b.depositAmount)}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {b.clientNote && (
                  <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 whitespace-pre-line">
                    <span className="font-bold block mb-1">Ghi chú đơn chụp:</span>
                    {b.clientNote}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#D9DFC8]">
                  {!hideFinancials && b.status === "CHO_XAC_NHAN" && (
                    <button
                      type="button"
                      onClick={() => onConfirmDeposit?.(b.id)}
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                    >
                      Duyệt cọc
                    </button>
                  )}
                  {b.status === "DA_COC" && (
                    <button
                      type="button"
                      onClick={() => onTransition?.(b.id, "DANG_CHUP")}
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold bg-purple-700 hover:bg-purple-800 text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                    >
                      Bắt đầu chụp
                    </button>
                  )}
                  {b.status === "DANG_CHUP" && (
                    <button
                      type="button"
                      onClick={() => onTransition?.(b.id, "CHO_DUYET_ANH")}
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold bg-[#B85A3F] hover:bg-[#9E4A32] text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                    >
                      Chụp xong
                    </button>
                  )}
                  {!hideFinancials && canConfirmFullPay && (
                    <button
                      type="button"
                      onClick={() => onConfirmFullPayment?.(b)}
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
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
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold border border-[#D9DFC8] bg-[#F4F6EC] text-[#263825] hover:bg-[#E5E8CE] inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                    >
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                      Đổi thợ ảnh
                    </button>
                  )}
                  {b.hasAlbum && b.albumId && !["CHO_XAC_NHAN", "DA_HUY"].includes(b.status) && (
                    <Link
                      to={`${albumLinkPrefix}/${b.albumId}`}
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold bg-[#263825] hover:bg-[#5F7B5C] text-white inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#789575]"
                    >
                      <ImageIcon className="w-4 h-4" aria-hidden="true" />
                      Mở Album
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
