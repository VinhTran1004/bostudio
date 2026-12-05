import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { TrendingUp, PieChart as PieChartIcon, Users } from "lucide-react";
import { formatVND } from "../../utils/format";

const CHART_PALETTE = {
  primary: "#789575",
  primaryHover: "#5F7B5C",
  deep: "#263825",
  sageMid: "#9EB69B",
  sageSoft: "#E5E8CE",
  terracotta: "#C87A5B",
  grid: "#E6EBD8",
  axis: "#51614F",
};

const PIE_COLORS = [
  "#5F7B5C",
  "#789575",
  "#C87A5B",
  "#9EB69B",
  "#263825",
  "#B5C4A1",
];

function RevenueTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0]?.payload || {};
  return (
    <div className="rounded-2xl bg-white border border-[#D9DFC8] shadow-lg px-4 py-3 text-xs">
      <p className="font-bold text-[#1C261B] mb-1.5">{label}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#51614F]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#5F7B5C]" aria-hidden="true" />
            Doanh thu thực nhận
          </span>
          <span className="font-bold text-[#1C261B] tabular-nums">
            {formatVND(item.revenue || 0)}
          </span>
        </div>
        {typeof item.bookings === "number" && (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[#51614F]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#9EB69B]" aria-hidden="true" />
              Đơn hoạt động
            </span>
            <span className="font-semibold text-[#1C261B] tabular-nums">
              {item.bookings} đơn
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function ServiceTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const entry = payload[0]?.payload || {};
  return (
    <div className="rounded-2xl bg-white border border-[#D9DFC8] shadow-lg px-4 py-3 text-xs">
      <p className="font-bold text-[#1C261B] mb-1">{entry.name}</p>
      <p className="text-[#51614F] tabular-nums">
        Lượt đặt: <span className="font-bold text-[#1C261B]">{entry.count || 0}</span>
      </p>
      {typeof entry.revenue === "number" && (
        <p className="text-[#51614F] tabular-nums mt-0.5">
          Doanh thu: <span className="font-bold text-[#263825]">{formatVND(entry.revenue)}</span>
        </p>
      )}
    </div>
  );
}

function PhotographerTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const completed = payload.find((p) => p.dataKey === "completed")?.value ?? 0;
  const inProgress = payload.find((p) => p.dataKey === "inProgress")?.value ?? 0;
  const total = completed + inProgress;

  return (
    <div className="rounded-2xl bg-white border border-[#D9DFC8] shadow-lg px-4 py-3 text-xs min-w-[180px]">
      <p className="font-bold text-[#1C261B] mb-2">{label}</p>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[#51614F]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#5F7B5C]" aria-hidden="true" />
            Hoàn thành
          </span>
          <span className="font-bold text-[#1C261B] tabular-nums">{completed} ca</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[#51614F]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#C87A5B]" aria-hidden="true" />
            Đang xử lý
          </span>
          <span className="font-bold text-[#1C261B] tabular-nums">{inProgress} ca</span>
        </div>
        <div className="pt-1.5 mt-1 border-t border-[#E6EBD8] flex items-center justify-between gap-3">
          <span className="font-semibold text-[#51614F]">Tổng phụ trách</span>
          <span className="font-bold text-[#263825] tabular-nums">{total} ca</span>
        </div>
      </div>
    </div>
  );
}

export default function DashboardCharts({
  monthlyData = [],
  serviceData = [],
  photographerData = [],
}) {
  const totalSixMonthRevenue = monthlyData.reduce(
    (sum, item) => sum + Number(item.revenue || 0),
    0
  );
  const totalSixMonthBookings = monthlyData.reduce(
    (sum, item) => sum + Number(item.bookings || 0),
    0
  );

  const activeServiceData = serviceData.filter((s) => Number(s.count || 0) > 0);
  const totalServiceBookings = activeServiceData.reduce(
    (sum, s) => sum + Number(s.count || 0),
    0
  );

  const totalCompletedShoots = photographerData.reduce(
    (sum, p) => sum + Number(p.completed || 0),
    0
  );
  const totalInProgressShoots = photographerData.reduce(
    (sum, p) => sum + Number(p.inProgress || 0),
    0
  );

  const formatYAxisVND = (v) => {
    if (!v) return "0";
    if (v >= 1_000_000) {
      const m = v / 1_000_000;
      return `${Number.isInteger(m) ? m : m.toFixed(1)}tr`;
    }
    if (v >= 1_000) {
      return `${Math.round(v / 1_000)}k`;
    }
    return String(v);
  };

  return (
    <section aria-label="Biểu đồ phân tích vận hành" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Biểu đồ 1: Doanh thu 6 tháng */}
      <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-[#D9DFC8] shadow-xs flex flex-col">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#1C261B] leading-snug">
                Doanh Thu 6 Tháng Gần Nhất
              </h3>
              <p className="text-xs text-[#51614F] mt-0.5">
                Dòng tiền thực nhận theo tháng (VNĐ)
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-bold text-[#263825] tabular-nums">
              {formatVND(totalSixMonthRevenue)}
            </p>
            <p className="text-xs text-[#51614F] tabular-nums">
              {totalSixMonthBookings} đơn hoạt động
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          {monthlyData.length === 0 ? (
            <div className="h-full rounded-xl bg-[#F4F6EC] border border-dashed border-[#D9DFC8] flex items-center justify-center text-sm text-[#51614F]">
              Chưa có dữ liệu doanh thu trong 6 tháng gần đây.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={CHART_PALETTE.primary} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={CHART_PALETTE.sageSoft} stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_PALETTE.grid} vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: CHART_PALETTE.axis }}
                  axisLine={{ stroke: CHART_PALETTE.grid }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: CHART_PALETTE.axis }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={formatYAxisVND}
                  width={48}
                />
                <Tooltip content={<RevenueTooltip />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Doanh thu"
                  stroke={CHART_PALETTE.primaryHover}
                  strokeWidth={2.5}
                  fill="url(#adminRevGrad)"
                  activeDot={{
                    r: 5,
                    fill: CHART_PALETTE.deep,
                    stroke: "#FFFFFF",
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Biểu đồ 2: Tỷ trọng gói dịch vụ */}
      <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-[#D9DFC8] shadow-xs flex flex-col">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
              <PieChartIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#1C261B] leading-snug">
                Tỷ Trọng Gói Chụp
              </h3>
              <p className="text-xs text-[#51614F] mt-0.5">
                Phân bổ lượt đặt theo gói dịch vụ
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E5E8CE] text-[#263825] tabular-nums shrink-0">
            {totalServiceBookings} lượt
          </span>
        </div>

        {activeServiceData.length === 0 ? (
          <div className="flex-1 min-h-[240px] rounded-xl bg-[#F4F6EC] border border-dashed border-[#D9DFC8] flex items-center justify-center text-sm text-[#51614F]">
            Chưa có lượt đặt gói dịch vụ nào.
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={activeServiceData}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {activeServiceData.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<ServiceTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <ul className="space-y-1.5 max-h-28 overflow-y-auto pr-1" aria-label="Chú thích tỷ trọng gói chụp">
              {activeServiceData.map((entry, idx) => {
                const pct =
                  totalServiceBookings > 0
                    ? Math.round((Number(entry.count || 0) / totalServiceBookings) * 100)
                    : 0;
                return (
                  <li
                    key={entry.name}
                    className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-lg bg-[#F7F8F3]"
                  >
                    <span className="flex items-center gap-2 min-w-0 text-[#1C261B] font-medium">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{entry.name}</span>
                    </span>
                    <span className="text-[#51614F] font-semibold tabular-nums shrink-0">
                      {entry.count} ({pct}%)
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Biểu đồ 3: Năng suất thợ ảnh */}
      <div className="lg:col-span-12 bg-white rounded-2xl p-6 border border-[#D9DFC8] shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E5E8CE] text-[#263825] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#1C261B] leading-snug">
                Năng Suất Ca Chụp Theo Nhiếp Ảnh Gia
              </h3>
              <p className="text-xs text-[#51614F] mt-0.5">
                So sánh số ca đã hoàn thành và đang xử lý của từng nhiếp ảnh gia
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F4F6EC] border border-[#D9DFC8] text-[#1C261B] font-semibold tabular-nums">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#5F7B5C]" aria-hidden="true" />
              Hoàn thành: {totalCompletedShoots}
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FDF5F1] border border-[#EED3C7] text-[#7D3B22] font-semibold tabular-nums">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#C87A5B]" aria-hidden="true" />
              Đang xử lý: {totalInProgressShoots}
            </span>
          </div>
        </div>

        <div className="h-64 w-full">
          {photographerData.length === 0 ? (
            <div className="h-full rounded-xl bg-[#F4F6EC] border border-dashed border-[#D9DFC8] flex items-center justify-center text-sm text-[#51614F]">
              Chưa có dữ liệu phân bổ ca chụp cho nhiếp ảnh gia.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={photographerData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_PALETTE.grid} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: CHART_PALETTE.axis }}
                  axisLine={{ stroke: CHART_PALETTE.grid }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: CHART_PALETTE.axis }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <Tooltip
                  content={<PhotographerTooltip />}
                  cursor={{ fill: "#F4F6EC", radius: 8 }}
                />
                <Bar
                  dataKey="completed"
                  name="Hoàn thành"
                  fill={CHART_PALETTE.primaryHover}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
                <Bar
                  dataKey="inProgress"
                  name="Đang xử lý"
                  fill={CHART_PALETTE.terracotta}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </section>
  );
}
