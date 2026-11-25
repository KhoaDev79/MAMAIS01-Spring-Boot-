"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useCallback, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Check, X, MapPin, CreditCard, RotateCw } from 'lucide-react';
import { getOrderByIdAPI } from '@/api/orderApi';
import { useAsyncData } from '@/hooks/useAsyncData';
import { formatVND, formatDate } from '@/utils/formatCurrency';
import { Card } from './AccountShell';
import { StatusChip, OrderButton } from './OrderCard';
import { useRebuy } from './orderActions';
import { PAYMENT_LABEL, PAYMENT_STATUS_LABEL, orderCode } from './accountConfig';
import { sizeText } from '@/utils/sizeLabel';
import CarrierTracking from '@/components/order/CarrierTracking';
import { customerTracking } from '@/utils/tracking';
import SiteImage from '@/components/ui/SiteImage';

const FLOW = ['pending', 'confirmed', 'shipping', 'completed'];

/** Các bước dòng thời gian: lấy mốc giờ từ lịch sử trạng thái (lần đầu vào mỗi trạng thái). */
function buildSteps(order, history) {
  const firstAt = {};
  for (const h of history || []) if (!firstAt[h.status]) firstAt[h.status] = h.at;
  firstAt.pending = firstAt.pending || order.createdAt;

  if (order.orderStatus === 'cancelled') {
    const reached = FLOW.filter((s) => firstAt[s]);
    return [
      ...reached.map((s) => ({ key: s, label: s, at: firstAt[s], state: 'done' })),
      { key: 'cancelled', label: 'cancelled', at: order.cancelledAt || firstAt.cancelled, state: 'cancelled', note: order.cancelledReason },
    ];
  }
  const current = FLOW.indexOf(order.orderStatus);
  return FLOW.map((s, i) => ({
    key: s,
    label: s,
    at: i <= current ? firstAt[s] || (s === 'completed' ? order.deliveredAt : null) : null,
    state: i < current || (i === current && s === 'completed') ? 'done' : i === current ? 'current' : 'todo',
  }));
}

function Timeline({ steps }) {
  const { t } = useT();
  return (
    <ol className="relative">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const dot = {
          done: 'bg-[#111] text-white',
          current: 'bg-white border-2 border-[#111]',
          todo: 'bg-white border border-[#D4D4D4]',
          cancelled: 'bg-[#DC2626] text-white',
        }[s.state];
        return (
          <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0">
            {!last && (
              <span
                className="absolute left-[13px] top-7 bottom-0 w-px"
                style={{ background: s.state === 'done' && steps[i + 1].state !== 'todo' ? '#111' : '#E5E5E5' }}
              />
            )}
            <span className={`relative z-10 h-7 w-7 shrink-0 rounded-full flex items-center justify-center ${dot}`}>
              {s.state === 'done' && <Check size={14} strokeWidth={2.25} />}
              {s.state === 'cancelled' && <X size={14} strokeWidth={2.25} />}
              {s.state === 'current' && <span className="h-2 w-2 rounded-full bg-[#111] animate-pulse" />}
            </span>
            <div className="pt-0.5 min-w-0">
              <p className={`text-[12px] sm:text-sm ${s.state === 'todo' ? 'text-[#9E9E9E]' : s.state === 'cancelled' ? 'text-[#DC2626] font-semibold' : 'text-[#111] font-medium'}`}>
                {t(`account.orders.step.${s.label}`)}
              </p>
              {s.at && <p className="text-xs text-[#6B6B6B] mt-0.5">{formatDate(s.at)}</p>}
              {s.state === 'current' && !s.at && <p className="text-xs text-[#6B6B6B] mt-0.5">{t('account.orders.processing')}</p>}
              {s.note && <p className="text-xs text-[#6B6B6B] mt-1">{t('account.orders.reason', { r: s.note })}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ label, value, strong, accent }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className={`text-[12px] sm:text-[13px] ${strong ? 'text-[#111] font-medium' : 'text-[#6B6B6B]'}`}>{label}</span>
      <span className={`tabular-nums text-right ${strong ? 'text-[12px] sm:text-lg font-semibold text-[#111]' : accent ? 'text-[12px] sm:text-sm text-[#16A34A]' : 'text-[12px] sm:text-sm text-[#111]'}`}>{value}</span>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-56 rounded bg-[#EDEDED]" />
      <div className="h-48 rounded-2xl bg-white border border-[#EDEDED]" />
      <div className="h-64 rounded-2xl bg-white border border-[#EDEDED]" />
    </div>
  );
}

export default function OrderDetailSection() {
  const { id } = useParams();
  const load = useCallback(() => getOrderByIdAPI(id).then(({ data }) => data), [id]);
  const { data, error, isLoading, reload } = useAsyncData(load);
  const { rebuy, rebuyingId } = useRebuy();
  const { t } = useT();

  const order = data?.order;
  useEffect(() => {
    if (order) document.title = `${t('meta.order', { code: orderCode(order) })} — MAMAÉ Atelier`;
  }, [order, t]);

  if (isLoading && !data) return <DetailSkeleton />;
  if (!order) {
    const notFound = error?.response?.status === 404 || error?.response?.status === 403;
    return (
      <Card className="px-6 py-14 text-center">
        <p className="text-[12px] sm:text-[15px] font-medium text-[#111]">{notFound ? t('account.orders.notFound') : t('account.orders.loadFail')}</p>
        <p className="mt-1 text-[12px] sm:text-[13px] text-[#6B6B6B]">{notFound ? t('account.orders.notFoundHint') : t('account.orders.checkConn')}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/account/orders" className="inline-flex items-center h-11 px-6 rounded-full border border-[#D4D4D4] text-[12px] sm:text-[13px] font-semibold text-[#111] hover:border-[#111]">{t('account.orders.backToList')}</Link>
          {!notFound && (
            <button type="button" onClick={reload} className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#111] text-white text-[12px] sm:text-[13px] font-semibold">
              <RotateCw size={15} /> {t('account.orders.retry')}
            </button>
          )}
        </div>
      </Card>
    );
  }

  const steps = buildSteps(order, data.history);
  const info = order.shippingInfo || {};
  const memberDiscount = order.memberDiscount || 0;
  const couponDiscount = Math.max(0, (order.discountAmount || 0) - memberDiscount);
  const canRebuy = order.orderStatus === 'completed' || order.orderStatus === 'cancelled';
  const itemCount = order.items.reduce((n, i) => n + (i.qty || 0), 0);

  return (
    <div>
      <Link href="/account/orders" className="hidden lg:inline-flex items-center text-[12px] sm:text-[13px] text-[#6B6B6B] hover:text-[#111] mb-3">
        ← {t('account.orders.title')}
      </Link>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[14px] sm:text-xl font-semibold tracking-tight text-[#111]">{t('account.orders.order', { code: orderCode(order) })}</h2>
          <p className="mt-1 text-[12px] sm:text-[13px] text-[#6B6B6B]">{t('account.orders.placedAt', { d: formatDate(order.createdAt) })}</p>
        </div>
        <StatusChip status={order.orderStatus} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px] items-start">
        <div className="space-y-4 min-w-0">
          <Card className="p-5 sm:p-6">
            <h3 className="text-[12px] sm:text-sm font-semibold text-[#111] mb-5">{t('account.orders.statusTitle')}</h3>
            <Timeline steps={steps} />
          </Card>

          {customerTracking(order) && (
            <Card className="p-5 sm:p-6"><CarrierTracking order={order} /></Card>
          )}

          <Card className="p-5 sm:p-6">
            <h3 className="text-[12px] sm:text-sm font-semibold text-[#111] mb-2">{t('account.orders.items', { n: itemCount })}</h3>
            <ul className="divide-y divide-[#F0F0F0]">
              {order.items.map((item, i) => (
                <li key={i} className="flex gap-4 py-4 last:pb-0">
                  <div className="h-[72px] w-[72px] shrink-0 rounded-xl overflow-hidden bg-[#F5F5F5]">
                    {item.image && <SiteImage src={item.image} alt={item.name} width={72} height={72} className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] sm:text-sm font-medium text-[#111] line-clamp-2">{item.name}</p>
                    <p className="mt-1 text-[12px] sm:text-[13px] text-[#6B6B6B]">
                      {[sizeText(item.size), item.colorName, t('account.orders.qty', { n: item.qty })].filter(Boolean).join(' · ')}
                    </p>
                    <p className="mt-1 text-[12px] sm:text-[13px] text-[#6B6B6B] sm:hidden">{t('account.orders.perItem', { p: formatVND(item.price) })}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[12px] sm:text-sm font-semibold text-[#111] tabular-nums">{formatVND(item.price * item.qty)}</p>
                    <p className="hidden sm:block mt-1 text-xs text-[#6B6B6B] tabular-nums">{t('account.orders.perItem', { p: formatVND(item.price) })}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-4 xl:sticky xl:top-24">
          <Card className="p-5 sm:p-6">
            <h3 className="text-[12px] sm:text-sm font-semibold text-[#111] mb-3">{t('account.orders.payment')}</h3>
            <Row label={t('account.orders.subtotal')} value={formatVND(order.itemsPrice)} />
            {couponDiscount > 0 && <Row label={`${t('account.orders.coupon')}${order.couponCode ? ` (${order.couponCode})` : ''}`} value={`−${formatVND(couponDiscount)}`} accent />}
            {memberDiscount > 0 && <Row label={t('account.orders.memberDiscount')} value={`−${formatVND(memberDiscount)}`} accent />}
            <Row label={t('account.orders.shipping')} value={order.shippingPrice > 0 ? formatVND(order.shippingPrice) : t('account.orders.contactFee')} />
            <div className="my-2 border-t border-[#F0F0F0]" />
            <Row label={t('account.orders.grandTotal')} value={formatVND(order.totalPrice)} strong />
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#EDEDED] bg-white px-3 py-2.5 text-[12px] sm:text-[13px] text-[#333]">
              <CreditCard size={16} strokeWidth={1.5} className="text-[#6B6B6B]" />
              {PAYMENT_LABEL[order.paymentMethod] ? t(`account.payment.${order.paymentMethod}`) : order.paymentMethod}
              <span className={`ml-auto ${order.paymentStatus === 'paid' ? 'text-[#16A34A]' : 'text-[#6B6B6B]'}`}>
                {PAYMENT_STATUS_LABEL[order.paymentStatus] ? t(`account.paymentStatus.${order.paymentStatus}`) : order.paymentStatus}
              </span>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h3 className="text-[12px] sm:text-sm font-semibold text-[#111] mb-3">{t('account.orders.shipTo')}</h3>
            <div className="flex gap-3">
              <MapPin size={18} strokeWidth={1.5} className="text-[#6B6B6B] mt-0.5 shrink-0" />
              <div className="min-w-0 text-[12px] sm:text-[13px] leading-relaxed">
                <p className="text-[12px] sm:text-sm font-medium text-[#111]">{info.fullName}</p>
                <p className="text-[#6B6B6B]">{info.phone}</p>
                <p className="text-[#6B6B6B]">{[info.street, info.ward, info.district, info.province].filter(Boolean).join(', ')}</p>
                {info.note && <p className="mt-2 text-[#6B6B6B] italic">{t('account.orders.note', { n: info.note })}</p>}
              </div>
            </div>
          </Card>

          {canRebuy && (
            <OrderButton variant="solid" className="w-full h-12" onClick={() => rebuy(order)} disabled={rebuyingId === order._id}>
              {rebuyingId === order._id ? t('account.orders.adding') : t('account.orders.rebuy')}
            </OrderButton>
          )}
          {order.orderStatus === 'shipping' && (
            <p className="text-[12px] sm:text-[13px] text-[#6B6B6B] px-1">
              {t('account.orders.onTheWay')} <Link href="/account/contact" className="text-[#111] underline underline-offset-2">{t('account.orders.contactShop')}</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

