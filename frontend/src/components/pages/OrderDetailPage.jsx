"use client";
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';;
import toast from 'react-hot-toast';
import { Check } from 'lucide-react';
import { getOrderByIdAPI } from '@/api/orderApi';
import Spinner from '@/components/ui/Spinner';
import { formatVND, formatDate } from '@/utils/formatCurrency';
import { ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHODS } from '@/utils/constants';

const STATUS_STEPS = ['pending', 'confirmed', 'shipping', 'completed'];

const STATUS_DOT_COLOR = {
  pending: '#D97706',
  confirmed: '#2563EB',
  shipping: '#2563EB',
  completed: '#16A34A',
  cancelled: '#DC2626',
};

const OrderDetailPage = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    document.title = 'Chi tiết đơn hàng — MAMAIS01';
    fetchOrder();
  }, [id]);

  const fetchOrder = async () => {
    try {
      const { data } = await getOrderByIdAPI(id);
      setOrder(data.order);
    } catch {
      toast.error('Không tìm thấy đơn hàng');
    } finally {
      setIsLoading(false);
    }
  };


  if (isLoading) return <div className="min-h-screen pt-24 flex justify-center items-center bg-white"><Spinner size="lg" /></div>;
  if (!order) return <div className="min-h-screen pt-24 text-center text-[#6B6B6B] text-xs uppercase tracking-normal bg-white">Không tìm thấy đơn hàng</div>;

  const status = ORDER_STATUS[order.orderStatus];
  const payStatus = PAYMENT_STATUS[order.paymentStatus];
  const currentStepIdx = STATUS_STEPS.indexOf(order.orderStatus);
  const payMethod = PAYMENT_METHODS.find((m) => m.value === order.paymentMethod);

  return (
    <div className="min-h-screen pt-24 pb-16 bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
          <div>
            <Link href="/orders" className="text-xs uppercase tracking-normal text-[#6B6B6B] hover:text-[#111] transition-colors mb-3 inline-block">
              ← Quay lại đơn hàng
            </Link>
            <h1 className="text-xl font-semibold tracking-tight text-[#111]">
              Đơn hàng #{order._id.slice(-8).toUpperCase()}
            </h1>
            <p className="text-xs text-[#6B6B6B] mt-1">{formatDate(order.createdAt)}</p>
          </div>
          <span className="inline-flex items-center gap-2 text-xs uppercase tracking-normal text-[#111]">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: STATUS_DOT_COLOR[order.orderStatus] || '#6B6B6B' }}
            />
            {status?.label}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left column */}
          <div className="lg:col-span-7 space-y-8">
            {/* Status timeline */}
            {order.orderStatus !== 'cancelled' && (
              <div className="p-6 sm:p-8" style={{ border: '1px solid #E5E5E5' }}>
                <h2 className="text-xs uppercase tracking-normal font-medium text-[#111] mb-8">Trạng thái đơn hàng</h2>
                <div className="flex items-start">
                  {STATUS_STEPS.map((step, i) => {
                    const s = ORDER_STATUS[step];
                    const isDone = i <= currentStepIdx;
                    const isActive = i === currentStepIdx;
                    const isLast = i === STATUS_STEPS.length - 1;

                    return (
                      <div key={step} className="flex items-start flex-1">
                        <div className="flex flex-col items-center">
                          {/* Step circle */}
                          {isDone && !isActive ? (
                            <div className="w-7 h-7 rounded-full bg-[#111] flex items-center justify-center">
                              <Check size={14} className="text-white" strokeWidth={2} />
                            </div>
                          ) : isActive ? (
                            <div className="w-7 h-7 rounded-full border-2 border-[#111] bg-white flex items-center justify-center">
                              <span className="text-[10px] font-semibold text-[#111]">{i + 1}</span>
                            </div>
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center" style={{ border: '1px solid #E5E5E5' }}>
                              <span className="text-[10px] text-[#6B6B6B]">{i + 1}</span>
                            </div>
                          )}
                          {/* Label */}
                          <p className="text-[10px] uppercase tracking-normal text-[#6B6B6B] mt-2 text-center w-16">
                            {s?.label}
                          </p>
                        </div>
                        {/* Connector line */}
                        {!isLast && (
                          <div className="flex-1 mt-3.5 mx-1">
                            <div
                              className="h-px w-full"
                              style={{ backgroundColor: i < currentStepIdx ? '#111' : '#E5E5E5' }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Items */}
            <div className="p-6 sm:p-8" style={{ border: '1px solid #E5E5E5' }}>
              <h2 className="text-xs uppercase tracking-normal font-medium text-[#111] mb-6">Sản phẩm</h2>
              <div className="space-y-0">
                {order.items.map((item, i) => (
                  <div key={i} className="flex gap-4 items-center py-4" style={{ borderBottom: i < order.items.length - 1 ? '1px solid #F0F0F0' : 'none' }}>
                    <img src={item.image} alt={item.name} className="w-16 h-16 object-cover bg-[#F5F5F5] flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#111] uppercase tracking-normal">{item.name}</p>
                      <p className="text-xs text-[#6B6B6B] mt-0.5">Size: {item.size} · SL: {item.qty}</p>
                    </div>
                    <p className="text-sm font-semibold text-[#111]">{formatVND(item.price * item.qty)}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Shipping info */}
            <div className="p-6 sm:p-8" style={{ border: '1px solid #E5E5E5' }}>
              <h2 className="text-xs uppercase tracking-normal font-medium text-[#111] mb-4">Địa chỉ giao hàng</h2>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#111]">{order.shippingInfo.fullName}</p>
                <p className="text-sm text-[#6B6B6B]">{order.shippingInfo.phone}</p>
                <p className="text-sm text-[#6B6B6B]">{[order.shippingInfo.street, order.shippingInfo.ward, order.shippingInfo.district, order.shippingInfo.province].filter(Boolean).join(', ')}</p>
                {order.shippingInfo.note && <p className="text-xs text-[#6B6B6B] italic mt-2">Ghi chú: {order.shippingInfo.note}</p>}
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="lg:col-span-5 space-y-8">
            {/* Payment summary */}
            <div className="p-6 sm:p-8" style={{ border: '1px solid #E5E5E5' }}>
              <h2 className="text-xs uppercase tracking-normal font-medium text-[#111] mb-6">Thanh toán</h2>
              <div className="space-y-4 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-xs uppercase tracking-normal text-[#6B6B6B]">Phương thức</span>
                  <span className="text-xs font-medium text-[#111] text-right">{payMethod?.label}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-xs uppercase tracking-normal text-[#6B6B6B]">Tạm tính</span>
                  <span className="text-xs text-[#111]">{formatVND(order.itemsPrice)}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-xs uppercase tracking-normal text-[#6B6B6B]">Giảm giá {order.couponCode && `(${order.couponCode})`}</span>
                    <span className="text-xs text-[#111]">-{formatVND(order.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between pb-4" style={{ borderBottom: '1px solid #E5E5E5' }}>
                  <span className="text-xs uppercase tracking-normal text-[#6B6B6B]">Phí ship</span>
                  <span className="text-xs font-medium text-[#111]">{order.shippingPrice === 0 ? 'LIÊN HỆ' : formatVND(order.shippingPrice)}</span>
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-xs uppercase tracking-normal text-[#6B6B6B]">Tổng cộng</span>
                  <span className="text-base font-bold text-[#111]">{formatVND(order.totalPrice)}</span>
                </div>
              </div>
            </div>



            {/* Actions */}
            <Link
              href="/shop"
              className="block w-full py-4 text-center bg-[#111] text-white text-xs uppercase tracking-normal font-medium hover:bg-[#333] transition-colors duration-150"
            >
              Tiếp tục mua sắm
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetailPage;
