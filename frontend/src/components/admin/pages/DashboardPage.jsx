"use client";
import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import AdminHeader from '@/components/admin/components/AdminHeader';
import Spinner from '@/components/ui/Spinner';
import { getAdminStatsAPI, getDetailedReportsAPI } from '@/api/orderApi';
import { formatVND } from '@/utils/formatCurrency';
import SiteImage from '@/components/ui/SiteImage';

const StatCard = ({ label, value, sub }) => (
  <div className="bg-white p-6" style={{ border: '1px solid #E5E5E5' }}>
    <p className="text-xs uppercase tracking-normal text-[#6B6B6B]">{label}</p>
    <div className="mt-4">
      <p className="text-3xl font-bold text-[#111]">{value}</p>
      {sub && <p className="text-xs text-[#6B6B6B] mt-2">{sub}</p>}
    </div>
  </div>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white px-4 py-3" style={{ border: '1px solid #E5E5E5' }}>
      <p className="text-[10px] text-[#6B6B6B] mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs font-medium text-[#111]">
          {p.dataKey === 'revenue' ? 'Revenue' : 'Orders'}: {p.dataKey === 'revenue' ? formatVND(p.value) : p.value}
        </p>
      ))}
    </div>
  );
};

const CustomLegend = () => (
  <div className="flex items-center justify-center gap-6 pt-5">
    <div className="flex items-center gap-2">
      <span className="w-2 h-2 rounded-full bg-[#111]" />
      <span className="text-xs text-[#6B6B6B]">Revenue</span>
    </div>
    <div className="flex items-center gap-2">
      <span className="w-2 h-2 rounded-full bg-[#D4D4D4]" />
      <span className="text-xs text-[#6B6B6B]">Orders</span>
    </div>
  </div>
);

const DashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    document.title = 'Dashboard — MAMAÉ Atelier';
    const fetchData = async () => {
      try {
        const [statsRes, reportsRes] = await Promise.all([
          getAdminStatsAPI(),
          getDetailedReportsAPI({ days: 30 }),
        ]);
        setStats(statsRes.data.stats);
        setReports(reportsRes.data);
      } catch (err) {
        console.warn(err?.message || err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  if (isLoading) return (
    <div className="flex-1 flex items-center justify-center bg-white">
      <Spinner size="lg" />
    </div>
  );

  const chartData = reports?.revenueByDay?.map((d) => ({
    date: d._id.slice(5),
    revenue: d.revenue,
    orders: d.orders,
  })) || [];

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Dashboard" />
      <div className="p-8 space-y-8 max-w-7xl mx-auto">
        {/* Stats cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E5E5]" style={{ border: '1px solid #E5E5E5' }}>
          <StatCard label="TOTAL REVENUE" value={formatVND(stats?.totalRevenue || 0)} sub="Received · all time" />
          <StatCard label="MONTH REVENUE" value={formatVND(stats?.monthRevenue || 0)} sub={`${stats?.revenueGrowth > 0 ? '+' : ''}${stats?.revenueGrowth}% vs last month`} />
          <StatCard label="TOTAL ORDERS" value={stats?.totalOrders?.toLocaleString() || 0} sub={`${stats?.pendingOrders} pending`} />
          <StatCard label="PRODUCTS" value={stats?.totalProducts?.toLocaleString() || 0} sub="Active" />
        </div>

        {/* Tiền chưa thu + đơn cần hoàn tiền (API đã trả, trước đây chưa hiện) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#E5E5E5]" style={{ border: '1px solid #E5E5E5' }}>
          <StatCard label="EXPECTED REVENUE" value={formatVND(stats?.expectedRevenue || 0)} sub="Not yet received · excluding cancelled orders" />
          <Link href="/admin/orders?status=cancelled" className="block hover:bg-[#FAFAFA] transition-colors duration-150">
            <StatCard
              label="REFUNDS DUE"
              value={(stats?.refundPendingOrders || 0).toLocaleString()}
              sub={stats?.refundPendingOrders > 0 ? 'Cancelled but paid — refund the customer, then mark "Refunded"' : 'Nothing to refund'}
            />
          </Link>
        </div>

        {/* Revenue chart */}
        <div className="bg-white p-8" style={{ border: '1px solid #E5E5E5' }}>
          <h2 className="text-xs uppercase tracking-normal text-[#6B6B6B] font-medium mb-8">REVENUE — LAST 30 DAYS</h2>
          {chartData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#E5E5E5" vertical={false} />
                  <XAxis dataKey="date" stroke="#6B6B6B" tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} dy={10} />
                  <YAxis stroke="#6B6B6B" tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} dx={-10} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line type="monotone" dataKey="revenue" stroke="#111111" strokeWidth={1.5} dot={false} activeDot={{ r: 3, fill: '#111' }} />
                  <Line type="monotone" dataKey="orders" stroke="#D4D4D4" strokeWidth={1.5} dot={false} activeDot={{ r: 3, fill: '#D4D4D4' }} />
                </LineChart>
              </ResponsiveContainer>
              <CustomLegend />
            </>
          ) : (
            <p className="text-xs text-[#6B6B6B] uppercase tracking-normal text-center py-20">No Data Available</p>
          )}
        </div>

        {/* Bottom grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Products */}
          <div className="bg-white p-8" style={{ border: '1px solid #E5E5E5' }}>
            <h2 className="text-xs uppercase tracking-normal text-[#6B6B6B] font-medium mb-8">TOP PRODUCTS</h2>
            <div className="space-y-0">
              {reports?.topProducts?.slice(0, 5).map((p, i) => (
                <div key={i} className="flex items-center gap-4 py-4" style={{ borderBottom: '1px solid #F0F0F0' }}>
                  <span className="text-sm font-bold text-[#111] w-6 text-center flex-shrink-0">
                    #{i + 1}
                  </span>
                  <div className="w-10 h-10 bg-[#F5F5F5] flex-shrink-0">
                    <SiteImage src={p.image} alt={p.name} width={40} height={40} sizes="40px" className="w-full h-full object-contain mix-blend-multiply" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[#111] truncate">{p.name}</p>
                    <p className="text-[10px] text-[#6B6B6B] uppercase tracking-normal mt-0.5">SOLD: {p.totalSold}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#111]">{formatVND(p.totalRevenue)}</span>
                </div>
              ))}
              {(!reports?.topProducts || reports.topProducts.length === 0) && (
                <p className="text-xs text-[#6B6B6B] uppercase tracking-normal text-center py-10">No Data Available</p>
              )}
            </div>
          </div>

          {/* Order Status */}
          <div className="bg-white p-8" style={{ border: '1px solid #E5E5E5' }}>
            <h2 className="text-xs uppercase tracking-normal text-[#6B6B6B] font-medium mb-8">ORDER STATUS</h2>
            {reports?.ordersByStatus && reports.ordersByStatus.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={reports.ordersByStatus.map((s) => ({ ...s, name: s._id }))}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#E5E5E5" vertical={false} />
                  <XAxis dataKey="name" stroke="#6B6B6B" tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} dy={10} />
                  <YAxis stroke="#6B6B6B" tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} dx={-10} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: '#FAFAFA' }} />
                  <Bar dataKey="count" fill="#111111" radius={0} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-[#6B6B6B] uppercase tracking-normal text-center py-20">No Data Available</p>
            )}
          </div>
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#E5E5E5]" style={{ border: '1px solid #E5E5E5' }}>
          {[
            { to: '/admin/orders', label: 'PENDING ORDERS', sub: `${stats?.pendingOrders || 0} ITEMS` },
            { to: '/admin/products', label: 'ADD PRODUCT', sub: 'INVENTORY' },
            { to: '/admin/coupons', label: 'CREATE COUPON', sub: 'PROMOTIONS' },
            { to: '/admin/reports', label: 'VIEW REPORTS', sub: 'ANALYTICS' },
          ].map((item) => (
            <Link key={item.to} href={item.to} className="bg-white p-6 hover:bg-[#FAFAFA] transition-colors duration-150 flex flex-col items-center justify-center text-center">
              <p className="text-xs font-medium uppercase tracking-normal text-[#111]">{item.label}</p>
              <p className="text-[10px] text-[#6B6B6B] uppercase tracking-normal mt-2">{item.sub}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
