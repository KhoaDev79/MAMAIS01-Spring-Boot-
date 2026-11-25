import Link from 'next/link';
import { Package } from 'lucide-react';
import { formatVND, formatDateOnly } from '@/utils/formatCurrency';
import { useT } from '@/i18n/LanguageProvider';

const STATUS = {
  pending: { label: 'Chờ xác nhận', className: 'bg-yellow-100 text-yellow-800' },
  confirmed: { label: 'Đã xác nhận', className: 'bg-blue-100 text-blue-800' },
  shipping: { label: 'Đang giao', className: 'bg-orange-100 text-orange-800' },
  completed: { label: 'Hoàn thành', className: 'bg-green-100 text-green-800' },
  cancelled: { label: 'Đã hủy', className: 'bg-red-100 text-red-700' },
};

/** Thẻ tóm tắt đơn hàng trong khung chat */
export default function ChatOrderCard({ order, onNavigate }) {
  const { t } = useT();
  const status = STATUS[order.status] || { label: order.status, className: 'bg-gray-100 text-gray-700' };
  const statusLabel = STATUS[order.status] ? t(`account.status.${order.status}`) : status.label;
  const more = order.itemCount > 1 ? t('chat.andMore', { n: order.itemCount - 1 }) : '';

  const content = (
    <div className="bg-white border border-[#E5E5E5] rounded-xl p-3 flex gap-3 items-start hover:border-[#111] transition-colors">
      <div className="w-9 h-9 rounded-lg bg-[#F5F5F5] flex items-center justify-center flex-shrink-0">
        <Package size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] sm:text-xs font-bold">#{order.code}</span>
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${status.className}`}>{statusLabel}</span>
        </div>
        <p className="text-[10px] sm:text-[11px] text-gray-500 mt-1 line-clamp-1">{order.firstItem}{more}</p>
        <div className="flex items-center justify-between mt-1">
          <span className="text-[10px] sm:text-[11px] text-gray-400">{formatDateOnly(order.createdAt)}</span>
          <span className="text-[11px] sm:text-xs font-semibold">{formatVND(order.totalPrice)}</span>
        </div>
      </div>
    </div>
  );

  return order.href ? (
    <Link href={order.href} onClick={onNavigate} className="block">{content}</Link>
  ) : (
    content
  );
}
