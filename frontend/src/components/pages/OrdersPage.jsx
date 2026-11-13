"use client";
import { useState, useEffect } from 'react';
import Link from 'next/link';;
import { getMyOrdersAPI } from '@/api/orderApi';
import Spinner from '@/components/ui/Spinner';
import { formatVND, formatDate } from '@/utils/formatCurrency';
import { ORDER_STATUS } from '@/utils/constants';

const STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đã xác nhận' },
  { value: 'shipping', label: 'Đang giao' },
  { value: 'completed', label: 'Hoàn thành' },
  { value: 'cancelled', label: 'Đã hủy' },
];

const STATUS_DOT = {
  pending: 'bg-yellow-500',
  confirmed: 'bg-blue-500',
  shipping: 'bg-orange-500',
  completed: 'bg-green-500',
  cancelled: 'bg-red-400',
};

const OrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('');

  useEffect(() => {
    document.title = 'Đơn hàng của tôi — MAMAIS01';
  }, []);

  // Tải đơn theo tab; bỏ qua kết quả cũ nếu khách đã chuyển sang tab khác (tránh hiện nhầm danh sách)
  useEffect(() => {
    let ignore = false;
    const params = activeTab ? { status: activeTab } : {};
    getMyOrdersAPI(params)
      .then(({ data }) => { if (!ignore) setOrders(data.orders); })
      .catch((err) => console.warn(err?.message || err))
      .finally(() => { if (!ignore) setIsLoading(false); });
    return () => { ignore = true; };
  }, [activeTab]);

  const changeTab = (value) => {
    if (value === activeTab) return;
    setIsLoading(true);
    setActiveTab(value);
  };

  return (
    <div className="min-h-screen pt-24 pb-16 bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <h1 className="text-xl font-semibold tracking-tight text-[#111] mb-8">ĐƠN HÀNG CỦA TÔI</h1>

        {/* Status tabs */}
        <div className="flex gap-6 flex-wrap mb-8" style={{ borderBottom: '1px solid #E5E5E5' }}>
          {STATUS_TABS.map((t) => (
            <button
              key={t.value}
              onClick={() => changeTab(t.value)}
              className={`pb-3 text-xs uppercase tracking-normal transition-colors duration-150 ${
                activeTab === t.value
                  ? 'text-[#111] font-medium border-b-2 border-[#111]'
                  : 'text-[#6B6B6B] hover:text-[#111]'
              }`}
              style={activeTab === t.value ? { marginBottom: '-1px' } : {}}
            >
              {t.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-xs text-[#6B6B6B] uppercase tracking-normal mb-6">Không có đơn hàng nào</p>
            <Link
              href="/shop"
              className="inline-block bg-[#111] text-white text-xs uppercase tracking-normal font-medium px-8 py-3 hover:bg-[#333] transition-colors duration-150"
            >
              Mua sắm ngay
            </Link>
          </div>
        ) : (
          <div>
            {orders.map((order) => {
              const status = ORDER_STATUS[order.orderStatus];
              const firstItem = order.items?.[0];
              const itemCount = order.items?.length || 0;
              const itemSummary = firstItem
                ? `${firstItem.name}${firstItem.size ? ` · Size ${firstItem.size}` : ''}${firstItem.quantity > 1 ? ` · ×${firstItem.quantity}` : ''}`
                : '';

              return (
                <div
                  key={order._id}
                  className="flex items-center gap-4 py-6"
                  style={{ borderBottom: '1px solid #E5E5E5' }}
                >
                  {/* Image */}
                  <div className="w-16 h-16 bg-[#F5F5F5] flex-shrink-0">
                    {firstItem?.image ? (
                      <img src={firstItem.image} alt={firstItem.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-[#6B6B6B]">N/A</div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold tracking-normal text-[#111]">
                          #{order._id.slice(-8).toUpperCase()}
                        </p>
                        <p className="text-xs text-[#6B6B6B] mt-0.5">{formatDate(order.createdAt)}</p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#111] flex-shrink-0">
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[order.orderStatus]}`} />
                        {status?.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B6B6B] mt-1 truncate">
                      {itemSummary}
                      {itemCount > 1 && ` (+${itemCount - 1} sản phẩm khác)`}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-sm font-semibold text-[#111]">{formatVND(order.totalPrice)}</span>
                      <Link
                        href={`/orders/${order._id}`}
                        className="text-xs uppercase tracking-normal text-[#111] hover:underline transition-colors"
                      >
                        Xem chi tiết →
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default OrdersPage;
