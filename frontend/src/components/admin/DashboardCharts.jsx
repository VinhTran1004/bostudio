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
  Legend,
} from "recharts";
import { formatVND } from "../../utils/format";

const PIE_COLORS = ["#3E5C3B", "#8B9E7B", "#E07A5F", "#B8CABA", "#D9A05B"];

export default function DashboardCharts({ monthlyData = [], serviceData = [], photographerData = [] }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Biểu đồ 1: Doanh thu 6 tháng */}
      <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm">
        <h3 className="font-bold text-base text-[#1E231D] mb-1">Doanh Thu 6 Tháng Gần Nhất</h3>
        <p className="text-xs text-[#8C9488] mb-5">Tổng doanh thu ước tính theo tháng (VNĐ)</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyData}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B9E7B" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#8B9E7B" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#EAE6DC" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000000)}tr`} />
              <Tooltip formatter={(val) => formatVND(val)} />
              <Area type="monotone" dataKey="revenue" name="Doanh thu" stroke="#3E5C3B" strokeWidth={2.5} fill="url(#revGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Biểu đồ 2: Tỷ trọng gói dịch vụ */}
      <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm">
        <h3 className="font-bold text-base text-[#1E231D] mb-1">Tỷ Trọng Gói Chụp</h3>
        <p className="text-xs text-[#8C9488] mb-5">Phân bổ số lượt đặt theo dịch vụ</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={serviceData} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                {serviceData.map((entry, idx) => (
                  <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Biểu đồ 3: Năng suất thợ ảnh */}
      <div className="lg:col-span-12 bg-white rounded-3xl p-6 border border-[#DDD8CC] shadow-sm">
        <h3 className="font-bold text-base text-[#1E231D] mb-1">Năng Suất Ca Chụp Theo Nhiếp Ảnh Gia</h3>
        <p className="text-xs text-[#8C9488] mb-5">So sánh số ca hoàn thành và đang xử lý</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={photographerData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EAE6DC" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="completed" name="Hoàn thành" fill="#3E5C3B" radius={[6, 6, 0, 0]} />
              <Bar dataKey="inProgress" name="Đang xử lý" fill="#E07A5F" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
