"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, X, PackageOpen, RotateCw } from 'lucide-react';
import { getMyOrdersAPI, getMyOrderCountsAPI } from '@/api/orderApi';
import { useAsyncData } from '@/hooks/useAsyncData';
import { SectionHeader } from './AccountShell';
import OrderCard, { OrderCardSkeleton } from './OrderCard';
import { CancelOrderSheet, useRebuy } from './orderActions';
import { ORDER_TABS } from './accountConfig';

const PAGE_SIZE = 10;
const VALID = new Set(ORDER_TABS.map((t) => t.value));

/** Tab trạng thái: cuộn ngang trên điện thoại, tab đang chọn tự cuộn vào giữa, chuyển tab bằng phím mũi tên. */
function StatusTabs({ value, counts, onChange }) {
  const listRef = useRef(null);

  useEffect(() => {
    const el = listRef.current?.querySelector('[aria-selected="true"]');
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [value]);

  const onKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const i = ORDER_TABS.findIndex((t) => t.value === value);
    const next = ORDER_TABS[(i + (e.key === 'ArrowRight' ? 1 : -1) + ORDER_TABS.length) % ORDER_TABS.length];
    onChange(next.value);
    requestAnimationFrame(() => listRef.current?.querySelector('[aria-selected="true"]')?.focus());
  };

  return (
    <div className="relative">
      <div
        ref={listRef}
        role="tablist"
        aria-label="Trạng thái đơn hàng"
        onKeyDown={onKeyDown}
        className="flex gap-1 overflow-x-auto no-scrollbar border-b border-[#E5E5E5] -mx-4 px-4 sm:mx-0 sm:px-0 scroll-px-4"
      >
        {ORDER_TABS.map((t) => {
          const active = t.value === value;
          const n = t.count ? counts?.[t.value] || 0 : 0;
          return (
            <button
              key={t.value || 'all'}
              role="tab"
              type="button"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(t.value)}
              className={`relative shrink-0 inline-flex items-center gap-1.5 h-12 px-3 text-sm whitespace-nowrap transition-colors ${
                active ? 'text-[#111] font-semibold' : 'text-[#6B6B6B] hover:text-[#111]'
              }`}
            >
              {t.label}
              {n > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#111] text-white text-[11px] font-semibold leading-5 text-center tabular-nums">
                  {n > 99 ? '99+' : n}
                </span>
              )}
              {active && <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-[#111]" />}
            </button>
          );
        })}
      </div>
      {/* Dải mờ bên phải báo hiệu còn tab bị che (điện thoại) */}
      <div className="pointer-events-none absolute right-[-16px] sm:right-0 top-0 bottom-px w-10 bg-gradient-to-l from-white to-transparent sm:hidden" />
    </div>
  );
}

function EmptyState({ query, status, onClear }) {
  return (
    <div className="rounded-2xl bg-white border border-[#EDEDED] px-6 py-14 text-center">
      <div className="mx-auto h-20 w-20 rounded-full bg-[#F5F5F5] flex items-center justify-center">
        <PackageOpen size={34} strokeWidth={1.25} className="text-[#9E9E9E]" />
      </div>
      {query ? (
        <>
          <p className="mt-5 text-[15px] font-medium text-[#111] break-words">Không tìm thấy đơn hàng phù hợp với “{query}”</p>
          <p className="mt-1 text-[13px] text-[#6B6B6B]">Thử tìm bằng mã đơn (DH… hoặc #8 ký tự) hay tên sản phẩm khác</p>
          <button type="button" onClick={onClear} className="mt-6 h-11 px-6 rounded-full border border-[#111] text-[13px] font-semibold text-[#111] hover:bg-[#111] hover:text-white transition-colors">
            Xóa tìm kiếm
          </button>
        </>
      ) : (
        <>
          <p className="mt-5 text-[15px] font-medium text-[#111]">{status ? 'Chưa có đơn ở mục này' : 'Bạn chưa có đơn hàng nào'}</p>
          <p className="mt-1 text-[13px] text-[#6B6B6B]">Khám phá các sản phẩm mới nhất của MAMAIS01</p>
          <Link href="/shop" className="mt-6 inline-flex items-center h-11 px-7 rounded-full border border-[#111] text-[13px] font-semibold tracking-[0.06em] text-[#111] hover:bg-[#111] hover:text-white transition-colors">
            MUA SẮM NGAY
          </Link>
        </>
      )}
    </div>
  );
}

function OrdersContent() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const rawStatus = params.get('status') || '';
  const status = VALID.has(rawStatus) ? rawStatus : '';
  const query = (params.get('q') || '').trim();

  // Ô tìm kiếm: gõ xong 300ms mới đổi URL (→ tải lại); trạng thái URL là nguồn chính
  const [text, setText] = useState(query);
  const [syncedQuery, setSyncedQuery] = useState(query);
  if (query !== syncedQuery) {
    setSyncedQuery(query);
    setText(query);
  }

  const setUrl = useCallback((next) => {
    const sp = new URLSearchParams(params.toString());
    Object.entries(next).forEach(([k, v]) => (v ? sp.set(k, v) : sp.delete(k)));
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  useEffect(() => {
    const t = text.trim();
    if (t === query) return undefined;
    const id = setTimeout(() => setUrl({ q: t }), 300);
    return () => clearTimeout(id);
  }, [text, query, setUrl]);

  useEffect(() => { document.title = 'Lịch sử đơn hàng — MAMAIS01'; }, []);

  // Số đếm theo trạng thái
  const loadCounts = useCallback(() => getMyOrderCountsAPI().then(({ data }) => data.counts), []);
  const { data: counts, reload: reloadCounts } = useAsyncData(loadCounts);

  // Trang 1 theo tab + từ khóa; "Xem thêm đơn" nối thêm trang sau (không cuộn vô hạn để còn tới chân trang)
  const loadFirst = useCallback(
    () => getMyOrdersAPI({ status: status || undefined, q: query || undefined, page: 1, limit: PAGE_SIZE }).then(({ data }) => data),
    [status, query]
  );
  const { data, error, isLoading, reload, setData } = useAsyncData(loadFirst);
  const key = `${status}|${query}`;
  const [more, setMore] = useState({ key, orders: [], page: 1, loading: false, error: false });
  const extra = more.key === key ? more : { key, orders: [], page: 1, loading: false, error: false };

  const orders = [...(data?.orders || []), ...extra.orders];
  const total = data?.pagination?.total ?? 0;
  const hasMore = orders.length < total;

  const loadMore = async () => {
    const page = extra.page + 1;
    setMore({ ...extra, loading: true, error: false });
    try {
      const { data: d } = await getMyOrdersAPI({ status: status || undefined, q: query || undefined, page, limit: PAGE_SIZE });
      setMore((m) => (m.key === key ? { ...m, orders: [...m.orders, ...d.orders], page, loading: false } : m));
    } catch {
      setMore((m) => (m.key === key ? { ...m, loading: false, error: true } : m));
    }
  };

  const [cancelling, setCancelling] = useState(null);
  const { rebuy, rebuyingId } = useRebuy();

  const onCancelled = (updated) => {
    const patch = (list) => list.map((o) => (o._id === updated._id ? { ...o, ...updated } : o));
    setData((d) => (d ? { ...d, orders: patch(d.orders) } : d));
    setMore((m) => ({ ...m, orders: patch(m.orders) }));
    reloadCounts();
  };

  const showSkeleton = isLoading && !data;
  const switching = isLoading && !!data;

  return (
    <div>
      <SectionHeader title="Lịch sử đơn hàng" />

      <div className="relative mb-2">
        <Search size={18} strokeWidth={1.5} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9E9E9E]" />
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 100))}
          placeholder="Tìm theo mã đơn hoặc tên sản phẩm"
          aria-label="Tìm đơn hàng"
          className="w-full h-12 rounded-xl bg-white border border-[#E5E5E5] pl-11 pr-11 text-sm text-[#111] placeholder:text-[#9E9E9E] outline-none focus:border-[#111] transition-colors [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <button
            type="button"
            onClick={() => { setText(''); setUrl({ q: '' }); }}
            aria-label="Xóa tìm kiếm"
            className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full flex items-center justify-center text-[#6B6B6B] hover:bg-[#F5F5F5] hover:text-[#111]"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        )}
      </div>

      <StatusTabs value={status} counts={counts} onChange={(v) => v !== status && setUrl({ status: v })} />

      <div className="mt-5" aria-live="polite" aria-busy={isLoading}>
        {error && data && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#F3D0D0] bg-[#FDF4F4] px-4 py-3 text-[13px] text-[#991B1B]">
            Không tải được đơn hàng
            <button type="button" onClick={reload} className="font-semibold underline underline-offset-2">Thử lại</button>
          </div>
        )}

        {showSkeleton ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <OrderCardSkeleton key={i} />)}</div>
        ) : error && !data ? (
          <div className="rounded-2xl bg-white border border-[#EDEDED] px-6 py-14 text-center">
            <p className="text-[15px] font-medium text-[#111]">Không tải được đơn hàng</p>
            <p className="mt-1 text-[13px] text-[#6B6B6B]">Vui lòng kiểm tra kết nối mạng rồi thử lại</p>
            <button type="button" onClick={reload} className="mt-6 inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#111] text-white text-[13px] font-semibold hover:bg-[#333]">
              <RotateCw size={15} strokeWidth={1.75} /> Thử lại
            </button>
          </div>
        ) : orders.length === 0 ? (
          <EmptyState query={query} status={status} onClear={() => { setText(''); setUrl({ q: '' }); }} />
        ) : (
          <>
            {query && (
              <p className="mb-3 text-[13px] text-[#6B6B6B]">
                {total} đơn khớp với “<span className="text-[#111]">{query}</span>”
              </p>
            )}
            <div className={`space-y-3 transition-opacity ${switching ? 'opacity-50' : ''}`}>
              {orders.map((o) => (
                <OrderCard key={o._id} order={o} onCancel={setCancelling} onRebuy={rebuy} rebuying={rebuyingId === o._id} />
              ))}
            </div>
            {hasMore && (
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={extra.loading}
                  className="h-11 px-7 rounded-full border border-[#D4D4D4] bg-white text-[13px] font-semibold text-[#111] hover:border-[#111] disabled:opacity-60 transition-colors"
                >
                  {extra.loading ? 'Đang tải…' : extra.error ? 'Tải lỗi · Thử lại' : `Xem thêm đơn (${total - orders.length})`}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <CancelOrderSheet key={cancelling?._id || "none"} order={cancelling} onClose={() => setCancelling(null)} onCancelled={onCancelled} />
    </div>
  );
}

export default function OrdersSection() {
  return (
    <Suspense fallback={<div className="space-y-3">{[0, 1, 2].map((i) => <OrderCardSkeleton key={i} />)}</div>}>
      <OrdersContent />
    </Suspense>
  );
}
