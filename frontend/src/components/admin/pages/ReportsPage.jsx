"use client";
import { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import AdminHeader from '@/components/admin/components/AdminHeader';
import Spinner from '@/components/ui/Spinner';
import { getDetailedReportsAPI } from '@/api/orderApi';
import { formatVND } from '@/utils/formatCurrency';
import SiteImage from '@/components/ui/SiteImage';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white px-4 py-3" style={{ border: '1px solid #E5E5E5' }}>
      <p className="text-[10px] text-[#6B6B6B] mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs font-medium text-[#111]">
          {p.dataKey === 'revenue' ? 'Doanh thu' : 'Đơn hàng'}: {p.dataKey === 'revenue' ? formatVND(p.value) : p.value}
        </p>
      ))}
    </div>
  );
};

const PERIOD_OPTIONS = [7, 14, 30, 90];

const AdminReportsPage = () => {
  const [days, setDays] = useState(30);
  const [reports, setReports] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    document.title = 'Báo cáo — Admin MAMAÉ Atelier';
    const fetchReports = async () => {
      setIsLoading(true);
      try {
        const { data } = await getDetailedReportsAPI({ days });
        setReports(data);
      } catch (err) {
        console.warn(err?.message || err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchReports();
  }, [days]);

  const revenueData = reports?.revenueByDay?.map((d) => ({
    date: d._id.slice(5),
    revenue: d.revenue,
    orders: d.orders,
  })) || [];

  const totalRevenue = revenueData.reduce((acc, d) => acc + d.revenue, 0);
  const totalOrders = revenueData.reduce((acc, d) => acc + d.orders, 0);
  const avgOrder = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Báo cáo doanh thu" />
      <div className="p-8 space-y-8 max-w-7xl mx-auto">
        {/* Period selector — text tab style */}
        <div className="flex gap-6" style={{ borderBottom: '1px solid #E5E5E5' }}>
          {PERIOD_OPTIONS.map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`pb-3 text-xs uppercase tracking-normal transition-colors duration-150 ${
                days === d
                  ? 'text-[#111] font-medium border-b-2 border-[#111]'
                  : 'text-[#6B6B6B] hover:text-[#111]'
              }`}
              style={days === d ? { marginBottom: '-1px' } : {}}
            >
              {d} ngày
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-3 gap-px bg-[#E5E5E5]" style={{ border: '1px solid #E5E5E5' }}>
              <div className="bg-white p-6">
                <p className="text-xs uppercase tracking-normal text-[#6B6B6B]">Tổng doanh thu ({days} ngày)</p>
                <p className="text-3xl font-bold text-[#111] mt-3">{formatVND(totalRevenue)}</p>
              </div>
              <div className="bg-white p-6">
                <p className="text-xs uppercase tracking-normal text-[#6B6B6B]">Tổng đơn hàng</p>
                <p className="text-3xl font-bold text-[#111] mt-3">{totalOrders}</p>
              </div>
              <div className="bg-white p-6">
                <p className="text-xs uppercase tracking-normal text-[#6B6B6B]">Giá trị đơn TB</p>
                <p className="text-3xl font-bold text-[#111] mt-3">{formatVND(Math.round(avgOrder))}</p>
              </div>
            </div>

            {/* Revenue + orders chart */}
            <div className="bg-white p-8" style={{ border: '1px solid #E5E5E5' }}>
              <h2 className="text-xs uppercase tracking-normal text-[#6B6B6B] font-medium mb-8">Doanh thu & Đơn hàng theo ngày</h2>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={revenueData}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#E5E5E5" vertical={false} />
                  <XAxis dataKey="date" stroke="#6B6B6B" tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} dy={10} />
                  <YAxis yAxisId="left" stroke="#6B6B6B" tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} dx={-10} />
                  <YAxis yAxisId="right" orientation="right" stroke="#6B6B6B" tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} dx={10} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="#111111" strokeWidth={1.5} dot={false} activeDot={{ r: 3, fill: '#111' }} />
                  <Line yAxisId="right" type="monotone" dataKey="orders" stroke="#D4D4D4" strokeWidth={1.5} dot={false} activeDot={{ r: 3, fill: '#D4D4D4' }} />
                </LineChart>
              </ResponsiveContainer>
              <div className="flex items-center justify-center gap-6 pt-5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#111]" />
                  <span className="text-xs text-[#6B6B6B]">Doanh thu</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#D4D4D4]" />
                  <span className="text-xs text-[#6B6B6B]">Số đơn</span>
                </div>
              </div>
            </div>

            {/* Top products table */}
            <div className="bg-white p-8" style={{ border: '1px solid #E5E5E5' }}>
              <h2 className="text-xs uppercase tracking-normal text-[#6B6B6B] font-medium mb-8">Top 10 sản phẩm bán chạy</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr style={{ borderBottom: '1px solid #E5E5E5' }}>
                      {['#', 'Sản phẩm', 'Đã bán', 'Doanh thu'].map((h) => (
                        <th key={h} className="text-left px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reports?.topProducts?.map((p, i) => (
                      <tr key={i} className="hover:bg-[#FAFAFA] transition-colors duration-100" style={{ borderBottom: '1px solid #F0F0F0' }}>
                        <td className="px-4 py-3">
                          <span className="text-sm font-bold text-[#111]">#{i + 1}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <SiteImage src={p.image} alt={p.name} width={40} height={40} sizes="40px" className="w-10 h-10 object-cover bg-[#F5F5F5]" />
                            <span className="text-sm text-[#111]">{p.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#6B6B6B]">{p.totalSold}</td>
                        <td className="px-4 py-3 text-sm font-semibold text-[#111]">{formatVND(p.totalRevenue)}</td>
                      </tr>
                    ))}
                    {(!reports?.topProducts || reports.topProducts.length === 0) && (
                      <tr><td colSpan={4} className="text-center py-10 text-xs text-[#6B6B6B] uppercase tracking-normal">Chưa có dữ liệu</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AdminReportsPage;
