"use client";
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import AdminHeader from '@/components/admin/components/AdminHeader';
import Spinner from '@/components/ui/Spinner';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getOutboxAPI, retryOutboxEventAPI, retryAllFailedOutboxAPI } from '@/api/outboxApi';
import { formatDate } from '@/utils/formatCurrency';

/** Trạng thái hiển thị của 1 sự kiện. */
const statusOf = (e) => {
  if (e.status === 'PENDING') return { dot: 'bg-yellow-400', text: 'Chờ xử lý' };
  if (e.status === 'PROCESSING') return { dot: 'bg-blue-400', text: 'Đang xử lý' };
  if (e.gaveUp) return { dot: 'bg-red-500', text: `Đã dừng sau ${e.attempts} lần lỗi` };
  return { dot: 'bg-orange-400', text: `Lỗi — tự thử lại lúc ${formatDate(e.nextAttemptAt)}` };
};

const AdminEventsPage = () => {
  const [busyId, setBusyId] = useState(null);
  const load = useCallback(
    () => getOutboxAPI().then(({ data }) => data).catch((error) => { toast.error('Không thể tải danh sách sự kiện'); throw error; }),
    []
  );
  const { data, isLoading, reload } = useAsyncData(load);
  const events = data?.events ?? [];
  const failed = data?.stats?.FAILED ?? 0;

  useEffect(() => {
    document.title = 'Email & sự kiện — Admin';
  }, []);

  const retry = async (e) => {
    setBusyId(e.id);
    try {
      await retryOutboxEventAPI(e.id);
      toast.success('Đã đưa vào hàng chờ, hệ thống sẽ gửi trong vài giây');
      setTimeout(reload, 3000);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gửi lại thất bại');
    } finally {
      setBusyId(null);
    }
  };

  const retryAll = async () => {
    if (!window.confirm(`Gửi lại ${failed} sự kiện lỗi? Hãy chắc chắn đã sửa nguyên nhân (ví dụ mật khẩu email).`)) return;
    try {
      const { data: r } = await retryAllFailedOutboxAPI();
      toast.success(`Đã đưa ${r.requeued} sự kiện vào hàng chờ`);
      setTimeout(reload, 3000);
    } catch {
      toast.error('Thao tác thất bại');
    }
  };

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Email & sự kiện" />
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <p className="text-xs text-[#6B6B6B] uppercase tracking-normal">
            Chờ {data?.stats?.PENDING ?? 0} · Đang xử lý {data?.stats?.PROCESSING ?? 0} · Lỗi {failed}
          </p>
          <div className="flex gap-3">
            <button
              onClick={reload}
              className="text-xs uppercase tracking-normal font-medium text-[#6B6B6B] px-6 py-3 hover:bg-[#F5F5F5] transition-colors duration-150"
              style={{ border: '1px solid #E5E5E5' }}
            >
              Tải lại
            </button>
            <button
              onClick={retryAll}
              disabled={failed === 0}
              className="text-xs uppercase tracking-normal font-medium text-[#111] px-6 py-3 hover:bg-[#F5F5F5] transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ border: '1px solid #111' }}
            >
              Gửi lại tất cả lỗi
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid #E5E5E5' }}>
                  {['Sự kiện', 'Đối tượng', 'Trạng thái', 'Lần thử', 'Lỗi gần nhất', 'Tạo lúc', 'Thao tác'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {events.map((e) => {
                  const st = statusOf(e);
                  return (
                    <tr key={e.id} className="hover:bg-[#FAFAFA] transition-colors duration-100" style={{ borderBottom: '1px solid #F0F0F0' }}>
                      <td className="px-4 py-3 text-sm text-[#111]">{e.label}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#111]">{e.ref}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#111]">
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.text}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6B6B6B]">{e.attempts}/{data.maxAttempts}</td>
                      <td className="px-4 py-3 text-xs text-[#6B6B6B] max-w-xs break-words">{e.lastError || '—'}</td>
                      <td className="px-4 py-3 text-xs text-[#6B6B6B] whitespace-nowrap">{formatDate(e.createdAt)}</td>
                      <td className="px-4 py-3">
                        {e.status === 'FAILED' && (
                          <button
                            onClick={() => retry(e)}
                            disabled={busyId === e.id}
                            className="text-xs text-[#6B6B6B] hover:text-[#111] transition-colors uppercase tracking-normal disabled:opacity-40"
                          >
                            Gửi lại
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {events.length === 0 && (
              <div className="text-center py-16 text-xs text-[#6B6B6B] uppercase tracking-normal">
                Không có sự kiện nào đang chờ hoặc lỗi — mọi email và đồng bộ đã xong
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminEventsPage;
