"use client";
import { useT } from '@/i18n/LanguageProvider';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatVND, formatDate } from '@/utils/formatCurrency';
import { STATUS_META, PAYMENT_LABEL, orderCode } from './accountConfig';
import { sizeText } from '@/utils/sizeLabel';
import SiteImage from '@/components/ui/SiteImage';

export function StatusChip({ status }) {
  const { t } = useT();
  const meta = STATUS_META[status] || { label: status, dot: '#6B6B6B', bg: '#F5F5F5', text: '#333' };
  return (
    <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-medium whitespace-nowrap" style={{ background: meta.bg, color: meta.text }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.dot }} />
      {STATUS_META[status] ? t(`account.status.${status}`) : meta.label}
    </span>
  );
}

export function OrderButton({ variant = 'outline', className = '', ...props }) {
  const styles = {
    outline: 'border border-[#D4D4D4] text-[#111] hover:border-[#111] bg-white',
    solid: 'bg-[#111] text-white hover:bg-[#333] border border-[#111]',
  };
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center h-10 px-4 rounded-full text-[12px] sm:text-[13px] font-medium transition-colors disabled:opacity-50 disabled:cursor-wait ${styles[variant]} ${className}`}
      {...props}
    />
  );
}

/** Thẻ 1 đơn (spec mục 5.3). Cả thẻ bấm được để mở chi tiết; các nút bên trong không kích hoạt việc mở thẻ. */
export default function OrderCard({ order, onRebuy, rebuying }) {
  const router = useRouter();
  const { t } = useT();
  const href = `/account/orders/${order._id}`;
  const items = order.items || [];
  const thumbs = items.slice(0, 3);
  const extra = items.length - thumbs.length;
  const first = items[0];
  const canRebuy = order.orderStatus === 'completed' || order.orderStatus === 'cancelled';
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };

  return (
    <article
      onClick={() => router.push(href)}
      className="group cursor-pointer rounded-2xl bg-white border border-[#EDEDED] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-[#D4D4D4] hover:shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-all"
    >
      <header className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#F0F0F0]">
        <div className="min-w-0 text-[12px] sm:text-[13px] flex flex-col sm:flex-row sm:items-baseline sm:gap-1.5">
          <span className="font-semibold text-[#111] tracking-tight">{orderCode(order)}</span>
          <span className="text-[#6B6B6B] text-xs sm:text-[13px]"><span className="hidden sm:inline">· </span>{formatDate(order.createdAt)}</span>
        </div>
        <StatusChip status={order.orderStatus} />
      </header>

      <div className="px-4 sm:px-5 py-4 flex items-center gap-4">
        <div className="flex -space-x-2 shrink-0">
          {thumbs.map((it, i) => (
            <div key={i} className="h-14 w-14 rounded-xl overflow-hidden bg-[#F5F5F5] ring-2 ring-white">
              {it.image
                ? <SiteImage src={it.image} alt="" width={56} height={56} className="h-full w-full object-cover" />
                : <div className="h-full w-full" />}
            </div>
          ))}
          {extra > 0 && (
            <div className="h-14 w-14 rounded-xl bg-[#F0F0F0] ring-2 ring-white flex items-center justify-center text-[12px] sm:text-[13px] font-semibold text-[#333]">
              +{extra}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] sm:text-sm font-medium text-[#111] line-clamp-2 sm:truncate">{first?.name}</p>
          <p className="mt-0.5 text-[12px] sm:text-[13px] text-[#6B6B6B]">
            {items.length > 1 ? t('account.orders.andMore', { n: items.length - 1 }) : [sizeText(first?.size), t('account.orders.qty', { n: first?.qty || 1 })].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>

      <footer className="px-4 sm:px-5 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-[12px] sm:text-[13px] text-[#6B6B6B]">
            {t('account.orders.total')} <span className="ml-1 text-[12px] sm:text-base font-semibold text-[#111] tabular-nums">{formatVND(order.totalPrice)}</span>
            <span className="ml-1">({PAYMENT_LABEL[order.paymentMethod] ? t(`account.payment.${order.paymentMethod}`) : order.paymentMethod})</span>
          </p>
          {order.discountAmount > 0 && (
            <p className="text-xs text-[#16A34A] mt-0.5">{t('account.orders.saved', { amount: formatVND(order.discountAmount) })}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Link
            href={href}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center justify-center h-10 px-4 rounded-full text-[12px] sm:text-[13px] font-medium border border-[#D4D4D4] text-[#111] hover:border-[#111] bg-white transition-colors"
          >
            {t('account.orders.view')}
          </Link>
          {canRebuy && (
            <OrderButton variant="solid" onClick={stop(() => onRebuy(order))} disabled={rebuying}>
              {rebuying ? t('account.orders.adding') : t('account.orders.rebuy')}
            </OrderButton>
          )}
        </div>
      </footer>
    </article>
  );
}

export function OrderCardSkeleton() {
  return (
    <div className="rounded-2xl bg-white border border-[#EDEDED] animate-pulse">
      <div className="flex justify-between px-5 py-4 border-b border-[#F0F0F0]">
        <div className="h-4 w-48 rounded bg-[#F0F0F0]" />
        <div className="h-6 w-24 rounded-full bg-[#F0F0F0]" />
      </div>
      <div className="px-5 py-4 flex gap-4 items-center">
        <div className="h-14 w-14 rounded-xl bg-[#F0F0F0]" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-2/3 rounded bg-[#F0F0F0]" />
          <div className="h-3 w-1/3 rounded bg-[#F0F0F0]" />
        </div>
      </div>
      <div className="px-5 pb-4 flex justify-between">
        <div className="h-5 w-40 rounded bg-[#F0F0F0]" />
        <div className="h-10 w-28 rounded-full bg-[#F0F0F0]" />
      </div>
    </div>
  );
}
