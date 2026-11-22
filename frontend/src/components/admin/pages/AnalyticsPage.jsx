"use client";
import { useState, useEffect, useCallback } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList,
} from 'recharts';
import toast from 'react-hot-toast';
import AdminHeader from '@/components/admin/components/AdminHeader';
import Spinner from '@/components/ui/Spinner';
import { getAnalyticsAPI, getKnowledgeStatusAPI, syncKnowledgeAPI } from '@/api/analyticsApi';
import { formatDate } from '@/utils/formatCurrency';

const PERIOD_OPTIONS = [7, 14, 30, 90];

const TOOL_LABELS = {
  searchProducts: 'Tìm sản phẩm (bộ lọc)',
  findProductsByNeed: 'Tìm theo nhu cầu (Vector DB)',
  getProductDetails: 'Chi tiết / bảng size',
  checkCoupon: 'Kiểm tra mã giảm giá',
  getMyOrders: 'Đơn hàng của tôi',
  trackOrder: 'Tra cứu đơn',
  contactSupport: 'Chuyển nhân viên',
};

const KNOWLEDGE_STATUS = {
  READY: { label: 'Sẵn sàng', className: 'text-green-700 bg-green-50' },
  INITIALIZING: { label: 'Đang khởi tạo', className: 'text-yellow-700 bg-yellow-50' },
  ERROR: { label: 'Lỗi (đang dùng chính sách đầy đủ)', className: 'text-red-700 bg-red-50' },
  DISABLED: { label: 'Đã tắt', className: 'text-[#6B6B6B] bg-[#F5F5F5]' },
};

const percent = (part, total) => (total > 0 ? `${Math.round((part / total) * 100)}%` : '—');

const StatCard = ({ label, value, hint }) => (
  <div className="bg-white p-6">
    <p className="text-xs uppercase tracking-normal text-[#6B6B6B]">{label}</p>
    <p className="text-3xl font-bold text-[#111] mt-3">{value}</p>
    {hint && <p className="text-[11px] text-[#6B6B6B] mt-1">{hint}</p>}
  </div>
);

const Section = ({ title, children, action }) => (
  <div className="bg-white p-8" style={{ border: '1px solid #E5E5E5' }}>
    <div className="flex items-center justify-between mb-8">
      <h2 className="text-xs uppercase tracking-normal text-[#6B6B6B] font-medium">{title}</h2>
      {action}
    </div>
    {children}
  </div>
);

const Empty = () => (
  <p className="text-center py-10 text-xs text-[#6B6B6B] uppercase tracking-normal">Chưa có dữ liệu</p>
);

const AnalyticsPage = () => {
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [knowledge, setKnowledge] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const loadKnowledge = useCallback(async () => {
    try {
      const { data: k } = await getKnowledgeStatusAPI();
      setKnowledge(k);
    } catch (err) {
      console.warn(err?.message || err);
    }
  }, []);

  useEffect(() => {
    document.title = 'Analytics — Admin MAMAÉ Atelier';
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      try {
        const [{ data: analytics }] = await Promise.all([getAnalyticsAPI({ days }), loadKnowledge()]);
        if (!cancelled) setData(analytics);
      } catch (err) {
        console.warn(err?.message || err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [days, loadKnowledge]);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const { data: res } = await syncKnowledgeAPI();
      const r = res.result || {};
      toast.success(`Đồng bộ xong: tạo embedding ${r.embedded ?? 0}, xóa ${r.removed ?? 0}`);
      await loadKnowledge();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Đồng bộ thất bại');
    } finally {
      setIsSyncing(false);
    }
  };

  const summary = data?.summary || {};
  const funnel = data?.funnel || [];
  const firstStep = funnel[0]?.sessions || 0;
  const funnelData = funnel.map((s) => ({ ...s, rate: percent(s.sessions, firstStep) }));
  const daily = (data?.daily || []).map((d) => ({ ...d, date: d.date.slice(5) }));
  const chat = data?.chatbot || {};
  const toolData = (chat.toolUsage || []).map((t) => ({ name: TOOL_LABELS[t.tool] || t.tool, count: t.count }));
  const kStatus = KNOWLEDGE_STATUS[knowledge?.status] || KNOWLEDGE_STATUS.DISABLED;

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Phân tích hành vi & Chatbot" />
      <div className="p-8 space-y-8 max-w-7xl mx-auto">
        <div className="flex gap-6" style={{ borderBottom: '1px solid #E5E5E5' }}>
          {PERIOD_OPTIONS.map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`pb-3 text-xs uppercase tracking-normal transition-colors duration-150 ${
                days === d ? 'text-[#111] font-medium border-b-2 border-[#111]' : 'text-[#6B6B6B] hover:text-[#111]'
              }`}
              style={days === d ? { marginBottom: '-1px' } : {}}
            >
              {d} ngày
            </button>
          ))}
        </div>

        <p className="text-[11px] text-[#6B6B6B]">
          Số liệu chỉ tính khách đã bấm &quot;Đồng ý&quot; ở banner thu thập dữ liệu. Không tính thao tác trong trang quản trị.
        </p>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <>
            {/* Tổng quan */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E5E5]" style={{ border: '1px solid #E5E5E5' }}>
              <StatCard label="Khách truy cập" value={summary.visitors ?? 0} hint="Theo id ẩn danh của trình duyệt" />
              <StatCard label="Phiên truy cập" value={summary.sessions ?? 0} hint="Hết phiên sau 30 phút không hoạt động" />
              <StatCard label="Lượt xem trang" value={summary.pageViews ?? 0} />
              <StatCard label="Đơn đặt thành công" value={summary.purchases ?? 0} />
            </div>

            {/* Phễu chuyển đổi */}
            <Section title="Phễu chuyển đổi (số phiên ở mỗi bước)">
              {firstStep === 0 && funnel.every((s) => !s.sessions) ? <Empty /> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={funnelData} layout="vertical" margin={{ left: 40, right: 60 }}>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E5E5E5" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="label" width={140} tick={{ fontSize: 11, fill: '#111' }} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: '#FAFAFA' }} formatter={(v) => [v, 'Phiên']} />
                    <Bar dataKey="sessions" fill="#111111" barSize={22}>
                      <LabelList dataKey="rate" position="right" style={{ fontSize: 11, fill: '#6B6B6B' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Section>

            {/* Theo ngày */}
            <Section title="Lượt xem trang & khách truy cập theo ngày">
              {daily.length === 0 ? <Empty /> : (
                <>
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={daily}>
                      <CartesianGrid strokeDasharray="4 4" stroke="#E5E5E5" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} dy={10} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#6B6B6B' }} tickLine={false} axisLine={false} dx={-10} />
                      <Tooltip formatter={(v, k) => [v, k === 'pageViews' ? 'Lượt xem trang' : 'Khách truy cập']} />
                      <Line type="monotone" dataKey="pageViews" stroke="#111111" strokeWidth={1.5} dot={{ r: 2, fill: '#111111' }} />
                      <Line type="monotone" dataKey="visitors" stroke="#A3A3A3" strokeWidth={1.5} dot={{ r: 2, fill: '#A3A3A3' }} />
                    </LineChart>
                  </ResponsiveContainer>
                  <div className="flex items-center justify-center gap-6 pt-5">
                    <span className="flex items-center gap-2 text-xs text-[#6B6B6B]"><span className="w-2 h-2 rounded-full bg-[#111]" />Lượt xem trang</span>
                    <span className="flex items-center gap-2 text-xs text-[#6B6B6B]"><span className="w-2 h-2 rounded-full bg-[#A3A3A3]" />Khách truy cập</span>
                  </div>
                </>
              )}
            </Section>

            <div className="grid lg:grid-cols-2 gap-8">
              <Section title="Sản phẩm được quan tâm nhiều nhất">
                {!data?.topProducts?.length ? <Empty /> : (
                  <table className="w-full">
                    <thead>
                      <tr style={{ borderBottom: '1px solid #E5E5E5' }}>
                        {['Sản phẩm', 'Lượt xem', 'Thêm vào giỏ'].map((h) => (
                          <th key={h} className="text-left px-2 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.topProducts.map((p) => (
                        <tr key={p.productId} style={{ borderBottom: '1px solid #F0F0F0' }}>
                          <td className="px-2 py-3 text-sm text-[#111]">{p.name || p.productId}</td>
                          <td className="px-2 py-3 text-xs text-[#6B6B6B]">{p.views}</td>
                          <td className="px-2 py-3 text-xs text-[#6B6B6B]">{p.addToCart}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Section>

              <Section title="Từ khóa tìm kiếm phổ biến">
                {!data?.topSearches?.length ? <Empty /> : (
                  <table className="w-full">
                    <thead>
                      <tr style={{ borderBottom: '1px solid #E5E5E5' }}>
                        {['Từ khóa', 'Số lần'].map((h) => (
                          <th key={h} className="text-left px-2 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.topSearches.map((s) => (
                        <tr key={s.query} style={{ borderBottom: '1px solid #F0F0F0' }}>
                          <td className="px-2 py-3 text-sm text-[#111]">{s.query}</td>
                          <td className="px-2 py-3 text-xs text-[#6B6B6B]">{s.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Section>
            </div>

            {/* Chatbot */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E5E5]" style={{ border: '1px solid #E5E5E5' }}>
              <StatCard label="Phiên mở chatbot" value={chat.openSessions ?? 0} />
              <StatCard label="Câu trả lời của chatbot" value={chat.responses ?? 0}
                hint={`Dùng RAG: ${chat.ragResponses ?? 0} · Lỗi: ${chat.errorResponses ?? 0}`} />
              <StatCard label="Thêm vào giỏ từ chatbot" value={chat.addToCartFromChat ?? 0} />
              <StatCard label="Thời gian trả lời TB" value={`${((chat.avgDurationMs ?? 0) / 1000).toFixed(1)}s`}
                hint={`Chuyển model dự phòng: ${percent(chat.fallbackResponses ?? 0, chat.responses ?? 0)}`} />
            </div>

            <div className="grid lg:grid-cols-2 gap-8">
              <Section title="Công cụ (tool) chatbot đã dùng">
                {!toolData.length ? <Empty /> : (
                  <ResponsiveContainer width="100%" height={Math.max(160, toolData.length * 40)}>
                    <BarChart data={toolData} layout="vertical" margin={{ left: 20, right: 40 }}>
                      <XAxis type="number" allowDecimals={false} hide />
                      <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 11, fill: '#111' }} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: '#FAFAFA' }} formatter={(v) => [v, 'Lần gọi']} />
                      <Bar dataKey="count" fill="#111111" barSize={18}>
                        <LabelList dataKey="count" position="right" style={{ fontSize: 11, fill: '#6B6B6B' }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Section>

              <Section
                title="Kho tri thức chatbot (Vector Database)"
                action={
                  <button
                    onClick={handleSync}
                    disabled={isSyncing || knowledge?.status === 'DISABLED'}
                    className="text-[10px] uppercase tracking-normal px-3 py-2 border border-[#111] hover:bg-[#111] hover:text-white transition-colors disabled:opacity-40"
                  >
                    {isSyncing ? 'Đang đồng bộ...' : 'Đồng bộ lại'}
                  </button>
                }
              >
                {!knowledge ? <Empty /> : (
                  <dl className="grid grid-cols-2 gap-y-4 text-sm">
                    <dt className="text-[#6B6B6B] text-xs uppercase">Trạng thái</dt>
                    <dd><span className={`text-xs font-medium px-2 py-1 ${kStatus.className}`}>{kStatus.label}</span></dd>
                    <dt className="text-[#6B6B6B] text-xs uppercase">Mục chính sách</dt>
                    <dd className="text-[#111]">{knowledge.lastSync?.policyDocuments ?? '—'}</dd>
                    <dt className="text-[#6B6B6B] text-xs uppercase">Sản phẩm</dt>
                    <dd className="text-[#111]">{knowledge.lastSync?.productDocuments ?? '—'}</dd>
                    <dt className="text-[#6B6B6B] text-xs uppercase">Chỉ mục</dt>
                    <dd className="text-[#111] text-xs break-words min-w-0">
                      {knowledge.index}
                      <span className="block text-[#6B6B6B]">{knowledge.dimensions} chiều · cosine</span>
                    </dd>
                    <dt className="text-[#6B6B6B] text-xs uppercase">Đồng bộ gần nhất</dt>
                    <dd className="text-[#111] text-xs">{knowledge.lastSyncAt ? formatDate(knowledge.lastSyncAt) : '—'}</dd>
                    {knowledge.lastError && (
                      <>
                        <dt className="text-[#6B6B6B] text-xs uppercase">Lỗi</dt>
                        <dd className="text-red-600 text-xs">{knowledge.lastError}</dd>
                      </>
                    )}
                  </dl>
                )}
              </Section>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AnalyticsPage;
