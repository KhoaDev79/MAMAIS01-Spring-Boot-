"use client";
import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { cancelOrderAPI } from '@/api/orderApi';
import { getProductByIdAPI } from '@/api/productApi';
import useCartStore from '@/store/useCartStore';
import { track } from '@/lib/tracking/tracker';
import Sheet, { SheetButton } from './Sheet';
import { CANCEL_REASONS, orderCode } from './accountConfig';

/**
 * Mua lại: lấy GIÁ và TỒN KHO HIỆN TẠI của từng món rồi thêm vào giỏ; bỏ qua món đã ngừng bán / hết size và báo cho khách.
 * Số lượng không vượt tồn kho (tính cả số đang có sẵn trong giỏ).
 */
export function useRebuy() {
  const [busyId, setBusyId] = useState(null);

  const rebuy = useCallback(async (order) => {
    setBusyId(order._id);
    try {
      const ids = [...new Set(order.items.map((i) => i.product).filter(Boolean))];
      const products = new Map();
      await Promise.all(ids.map((id) => getProductByIdAPI(id)
        .then(({ data }) => products.set(id, data.product))
        .catch(() => {})));

      const store = useCartStore.getState();
      const added = [];
      const skipped = [];
      for (const item of order.items) {
        const p = products.get(item.product);
        const variant = p?.variants?.find((v) => v.size === item.size);
        const inCart = store.items.find((c) => c.product === item.product && c.size === item.size && !c.color)?.qty || 0;
        const canAdd = Math.min(item.qty, (variant?.stock || 0) - inCart);
        if (!p || p.isActive === false || canAdd <= 0) {
          skipped.push(item.name);
          continue;
        }
        useCartStore.getState().addItem({
          product: p._id,
          name: p.name,
          image: p.images?.[0] || item.image || '',
          price: p.price,
          size: item.size,
          qty: canAdd,
          stock: variant.stock,
        });
        track('add_to_cart', { productId: p._id, name: p.name, size: item.size, qty: canAdd, price: p.price, source: 'rebuy' });
        added.push(canAdd < item.qty ? `${p.name} (còn ${canAdd})` : p.name);
      }

      if (added.length === 0) {
        toast.error('Các sản phẩm trong đơn này đã hết hàng hoặc ngừng bán');
        return;
      }
      if (skipped.length) {
        toast(`Đã thêm ${added.length} sản phẩm vào giỏ. Hết hàng: ${skipped.join(', ')}`, { icon: 'ℹ️', duration: 5000 });
      } else {
        toast.success(`Đã thêm ${added.length} sản phẩm vào giỏ theo giá hiện tại`);
      }
      useCartStore.getState().openCart?.();
    } finally {
      setBusyId(null);
    }
  }, []);

  return { rebuy, rebuyingId: busyId };
}

/** Hộp xác nhận hủy đơn: chọn lý do (bắt buộc) + ghi chú thêm khi chọn "Lý do khác". */
export function CancelOrderSheet({ order, onClose, onCancelled }) {
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [saving, setSaving] = useState(false);
  const finalReason = reason === 'other' ? other.trim() : reason;

  const submit = async () => {
    if (!finalReason) return;
    setSaving(true);
    try {
      const { data } = await cancelOrderAPI(order._id, { reason: finalReason });
      toast.success(`Đã hủy đơn ${orderCode(order)}`);
      onCancelled(data.order);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không hủy được đơn, vui lòng thử lại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={!!order}
      onClose={saving ? () => {} : onClose}
      title={`Hủy đơn ${order ? orderCode(order) : ''}`}
      description="Đơn đã hủy không khôi phục được. Mã giảm giá đã dùng (nếu có) sẽ được hoàn lượt."
      footer={<>
        <SheetButton variant="secondary" onClick={onClose} disabled={saving}>Giữ đơn</SheetButton>
        <SheetButton variant="danger" onClick={submit} disabled={!finalReason || saving}>
          {saving ? 'Đang hủy…' : 'Hủy đơn'}
        </SheetButton>
      </>}
    >
      <fieldset>
        <legend className="text-[13px] font-medium text-[#111] mb-2">Lý do hủy</legend>
        <div className="space-y-1.5">
          {[...CANCEL_REASONS, 'other'].map((r) => (
            <label
              key={r}
              className={`flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl border cursor-pointer text-sm transition-colors ${
                reason === r ? 'border-[#111] bg-[#FAFAFA]' : 'border-[#E5E5E5] hover:border-[#BDBDBD]'
              }`}
            >
              <input type="radio" name="cancel-reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="accent-[#111] h-4 w-4" />
              {r === 'other' ? 'Lý do khác' : r}
            </label>
          ))}
        </div>
        {reason === 'other' && (
          <textarea
            autoFocus
            value={other}
            onChange={(e) => setOther(e.target.value.slice(0, 300))}
            rows={3}
            placeholder="Cho shop biết lý do để phục vụ bạn tốt hơn"
            className="mt-2 w-full rounded-xl border border-[#E5E5E5] px-3.5 py-3 text-sm outline-none focus:border-[#111] resize-none"
          />
        )}
      </fieldset>
    </Sheet>
  );
}
