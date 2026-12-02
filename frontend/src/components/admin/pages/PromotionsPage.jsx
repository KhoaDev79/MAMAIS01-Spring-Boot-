"use client";
import { useCallback, useEffect, useState } from 'react';
import { useUrlParams } from '@/hooks/useUrlState';
import toast from 'react-hot-toast';
import AdminHeader from '@/components/admin/components/AdminHeader';
import PromotionFormModal from '@/components/admin/promotions/PromotionFormModal';
import ConfirmModal from '@/components/admin/promotions/ConfirmModal';
import Spinner from '@/components/ui/Spinner';
import Dropdown from '@/components/ui/Dropdown';
import ActionMenu from '@/components/ui/ActionMenu';
import { useAsyncData } from '@/hooks/useAsyncData';
import {
  deletePromotionAPI, duplicatePromotionAPI, getAdminPromotionAPI, getAdminPromotionsAPI, promotionActionAPI,
} from '@/api/promotionApi';
import { PROMO_STATUS, PROMO_TYPES, discountLabel, formatVn, vnInputToIso } from '@/components/admin/promotions/promotionUtils';

const FILTER_DEFAULTS = { status: '', type: '', from: '', to: '' };

const select = 'h-9 px-3 text-[12px] text-[#111] bg-white border border-[#E5E5E5] focus:border-[#111] focus:outline-none';
const action = 'text-[11px] uppercase tracking-normal text-[#6B6B6B] hover:text-[#111] transition-colors whitespace-nowrap';

/** % thời gian đã trôi qua của chương trình đang chạy (thanh tiến độ). */
const elapsedPercent = (start, end) => {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  return Math.min(100, Math.max(0, ((Date.now() - s) / (e - s)) * 100));
};

/** "3 ngày" / "5 giờ" / "12 phút" */
const span = (ms) => {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m} phút`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} giờ` : `${Math.round(h / 24)} ngày`;
};

/** Dòng nhắc dưới thời gian: còn bao lâu / bắt đầu sau bao lâu. */
const timeHint = (p) => {
  const now = Date.now();
  if (p.status === 'ACTIVE') return `Còn ${span(new Date(p.endsAt).getTime() - now)}`;
  if (p.status === 'SCHEDULED') return `Bắt đầu sau ${span(new Date(p.startsAt).getTime() - now)}`;
  if (p.status === 'PAUSED') return `Tạm dừng · còn ${span(new Date(p.endsAt).getTime() - now)}`;
  if (p.status === 'ENDED') return `Đã kết thúc ${formatVn(p.endedAt || p.endsAt).split(' ')[0]}`;
  return 'Chưa công khai';
};

/**
 * Admin → Promotions: danh sách chương trình (lọc theo trạng thái / loại / thời gian), tạo / sửa / xem trước, công khai,
 * tạm dừng, chạy lại, kết thúc, nhân bản, xóa (có xác nhận). Trạng thái do server tính theo đồng hồ.
 */
export default function PromotionsPage() {
  const [filters, setFilters] = useUrlParams(FILTER_DEFAULTS); // giữ trên URL: F5 không mất bộ lọc
  const [modal, setModal] = useState({ open: false, promotion: null });
  const [confirm, setConfirm] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => { document.title = 'Chương trình khuyến mãi — Admin'; }, []);

  const load = useCallback(() => {
    const params = {};
    if (filters.status) params.status = filters.status;
    if (filters.type) params.type = filters.type;
    if (filters.from) params.from = vnInputToIso(`${filters.from}T00:00`);
    if (filters.to) params.to = vnInputToIso(`${filters.to}T23:59`);
    return getAdminPromotionsAPI(params)
      .then(({ data }) => data.promotions)
      .catch((err) => { toast.error('Không tải được danh sách chương trình'); throw err; });
  }, [filters]);
  const { data, isLoading, reload } = useAsyncData(load);
  const promotions = data ?? [];

  const openCreate = () => setModal({ open: true, promotion: null });
  const openEdit = async (p) => {
    setBusyId(p.id);
    try {
      const { data: d } = await getAdminPromotionAPI(p.id);
      setModal({ open: true, promotion: d.promotion });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không tải được chương trình');
    } finally {
      setBusyId(null);
    }
  };
  const closeModal = useCallback(() => setModal((m) => ({ ...m, open: false })), []);

  const run = async (p, fn, success) => {
    setBusyId(p.id);
    try {
      await fn();
      toast.success(success);
      reload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Thao tác thất bại');
      reload();
    } finally {
      setBusyId(null);
    }
  };

  const ask = (opts) => setConfirm(opts);
  const preview = (p) => window.open(`/promotions/${p.slug}?preview=${p.id}`, '_blank', 'noopener');

  const actionsFor = (p) => {
    const list = [];
    list.push({ label: p.status === 'ENDED' ? 'Xem' : 'Sửa', onClick: () => openEdit(p) });
    list.push({ label: 'Xem trước', onClick: () => preview(p) });
    if (p.status === 'DRAFT') {
      list.push({
        label: 'Công khai', onClick: () => ask({
          title: `Công khai "${p.name}"?`,
          message: new Date(p.startsAt) <= new Date()
            ? 'Chương trình hiển thị ngay trên website và áp giá khuyến mãi.'
            : `Chương trình tự hiển thị lúc ${formatVn(p.startsAt)}.`,
          confirmLabel: 'Công khai',
          run: () => run(p, () => promotionActionAPI(p.id, 'publish', p.version), 'Đã công khai'),
        }),
      });
    }
    if (p.status === 'ACTIVE' || p.status === 'SCHEDULED') {
      list.push({
        label: 'Tạm dừng', onClick: () => ask({
          title: `Tạm dừng "${p.name}"?`,
          message: 'Chương trình ẩn khỏi website và giá trở về bình thường cho tới khi chạy lại.',
          confirmLabel: 'Tạm dừng',
          run: () => run(p, () => promotionActionAPI(p.id, 'pause', p.version), 'Đã tạm dừng'),
        }),
      });
    }
    if (p.status === 'PAUSED') {
      list.push({ label: 'Chạy lại', onClick: () => run(p, () => promotionActionAPI(p.id, 'resume', p.version), 'Đã chạy lại') });
    }
    if (['ACTIVE', 'SCHEDULED', 'PAUSED'].includes(p.status)) {
      list.push({
        label: 'Kết thúc', danger: true, onClick: () => ask({
          title: `Kết thúc "${p.name}" ngay?`,
          message: 'Chương trình bị gỡ khỏi website ngay, giá trở về bình thường. Không thể mở lại (có thể nhân bản để chạy đợt mới). Lịch sử được giữ lại.',
          confirmLabel: 'Kết thúc', danger: true,
          run: () => run(p, () => promotionActionAPI(p.id, 'end', p.version), 'Đã kết thúc chương trình'),
        }),
      });
    }
    list.push({ label: 'Nhân bản', onClick: () => run(p, () => duplicatePromotionAPI(p.id), 'Đã tạo bản sao (bản nháp)') });
    if (p.status === 'DRAFT' || p.status === 'SCHEDULED' || (p.status === 'ENDED' && p.endedAt && new Date(p.endedAt) < new Date(p.startsAt))) {
      list.push({
        label: 'Xóa', danger: true, onClick: () => ask({
          title: `Xóa "${p.name}"?`,
          message: 'Chương trình chưa từng chạy sẽ bị xóa vĩnh viễn. Không thể hoàn tác.',
          confirmLabel: 'Xóa', danger: true,
          run: () => run(p, () => deletePromotionAPI(p.id), 'Đã xóa chương trình'),
        }),
      });
    }
    return list;
  };

  const setFilter = (e) => setFilters((f) => ({ ...f, [e.target.name]: e.target.value }));
  const counts = promotions.reduce((acc, p) => ({ ...acc, [p.status]: (acc[p.status] || 0) + 1 }), {});

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Chương trình khuyến mãi" />
      <div className="p-8 max-w-7xl mx-auto">
        {/* Bộ lọc */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-normal text-[#6B6B6B]">Trạng thái</span>
              <Dropdown variant="box" align="left" className="w-40" label="Trạng thái" value={filters.status}
                onChange={(v) => setFilters((f) => ({ ...f, status: v }))}
                options={[{ value: '', label: 'Tất cả' }, ...Object.entries(PROMO_STATUS).map(([k, v]) => ({ value: k, label: v.label }))]} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-normal text-[#6B6B6B]">Loại</span>
              <Dropdown variant="box" align="left" className="w-40" label="Loại" value={filters.type}
                onChange={(v) => setFilters((f) => ({ ...f, type: v }))}
                options={[{ value: '', label: 'Tất cả' }, ...PROMO_TYPES]} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-normal text-[#6B6B6B]">Từ ngày</span>
              <input type="date" name="from" value={filters.from} onChange={setFilter} className={select} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-normal text-[#6B6B6B]">Đến ngày</span>
              <input type="date" name="to" value={filters.to} onChange={setFilter} className={select} />
            </label>
            {(filters.status || filters.type || filters.from || filters.to) && (
              <button type="button" onClick={() => setFilters({ status: '', type: '', from: '', to: '' })} className={`${action} h-9`}>Xóa lọc</button>
            )}
          </div>
          <button onClick={openCreate}
            className="text-xs uppercase tracking-normal font-medium text-[#111] px-6 py-3 hover:bg-[#F5F5F5] transition-colors duration-150"
            style={{ border: '1px solid #111' }}>
            + Tạo chương trình
          </button>
        </div>

        <p className="mb-2 text-[11px] text-[#6B6B6B] uppercase tracking-[0.06em]">
          {promotions.length} chương trình
          {Object.entries(counts).map(([k, n]) => ` · ${PROMO_STATUS[k]?.label || k}: ${n}`).join('')}
        </p>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#E5E5E5]">
                  {['Chương trình', 'Thời gian (giờ VN)', 'Mức giảm', 'Sản phẩm', 'Trạng thái', ''].map((h, i) => (
                    <th key={h || i} className={`px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-[0.06em] whitespace-nowrap ${
                      i === 2 || i === 3 ? 'text-right' : 'text-left'}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {promotions.map((p) => {
                  const st = PROMO_STATUS[p.status] || { label: p.status, dot: 'bg-[#BDBDBD]' };
                  const type = PROMO_TYPES.find((t) => t.value === p.type)?.label || p.type;
                  const progress = p.status === 'ACTIVE' ? elapsedPercent(p.startsAt, p.endsAt) : null;
                  const [main, ...more] = actionsFor(p);
                  const preview = more.find((a) => a.label === 'Xem trước');
                  const rest = more.filter((a) => a !== preview);
                  return (
                    <tr key={p.id} className="group border-b border-[#F0F0F0] hover:bg-[#FAFAFA] transition-colors duration-100">
                      <td className="px-4 py-4 min-w-[220px]">
                        <button type="button" onClick={() => openEdit(p)} className="text-left">
                          <span className="block text-[14px] font-medium text-[#111] group-hover:underline underline-offset-4">{p.name}</span>
                        </button>
                        <span className="mt-1 flex items-center gap-2 text-[11px] text-[#9E9E9E]">
                          {type !== p.name && <span className="uppercase tracking-[0.04em] text-[#6B6B6B]">{type}</span>}
                          {type !== p.name && <span aria-hidden="true">·</span>}
                          <span className="truncate">/promotions/{p.slug}</span>
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="block text-[12px] text-[#111] tabular-nums">{formatVn(p.startsAt)} → {formatVn(p.endsAt)}</span>
                        <span className="mt-1 block text-[11px] text-[#9E9E9E]">{timeHint(p)}</span>
                        {progress != null && (
                          <span className="mt-2 block h-[2px] w-40 bg-[#EEEEEE]" aria-hidden="true">
                            <span className="block h-full bg-[#111]" style={{ width: `${progress}%` }} />
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right text-[13px] text-[#111] whitespace-nowrap tabular-nums">{discountLabel(p)}</td>
                      <td className="px-4 py-4 text-right text-[13px] text-[#111] tabular-nums">{p.productCount}</td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 border border-[#E5E5E5] px-2.5 py-1 text-[11px] text-[#111]">
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {busyId === p.id ? <div className="flex justify-end"><Spinner size="sm" /></div> : (
                          <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                            <button type="button" onClick={main.onClick}
                              className="h-8 px-3 text-[11px] uppercase tracking-[0.04em] text-[#111] border border-[#E5E5E5] hover:border-[#111] transition-colors">
                              {main.label}
                            </button>
                            {preview && (
                              <button type="button" onClick={preview.onClick}
                                className="h-8 px-3 text-[11px] uppercase tracking-[0.04em] text-[#6B6B6B] hover:text-[#111] transition-colors">
                                {preview.label}
                              </button>
                            )}
                            <ActionMenu items={rest} label={`Thao tác khác — ${p.name}`} />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {promotions.length === 0 && (
              <div className="text-center py-16 text-xs text-[#6B6B6B] uppercase tracking-normal">Chưa có chương trình nào</div>
            )}
          </div>
        )}
      </div>

      <PromotionFormModal isOpen={modal.open} promotion={modal.promotion} onClose={closeModal} onSaved={() => reload()} />
      <ConfirmModal
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        danger={confirm?.danger}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { const r = confirm.run; setConfirm(null); r(); }}
      />
    </div>
  );
}
