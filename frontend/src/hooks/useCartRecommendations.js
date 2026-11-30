"use client";
import { useEffect, useMemo, useState } from 'react';
import { getCartRecommendationsAPI } from '@/api/productApi';
import { CONSENT_EVENT, personalizationId } from '@/lib/tracking/tracker';
import useAuthStore from '@/store/useAuthStore';

/**
 * Gợi ý theo giỏ hàng. Chỉ gọi lại API khi BỘ sản phẩm / size trong giỏ đổi (đổi số lượng thì không),
 * chờ 300ms để khách bấm liên tục không gọi nhiều lần; đang tải lại thì giữ gợi ý cũ (không nhấp nháy).
 * Món vừa được thêm vào giỏ bị lọc ra ngay ở trình duyệt, không đợi API.
 * Cá nhân hoá: khách đã đồng ý cookie → gửi định danh trình duyệt để server gợi ý theo lịch sử xem / thêm giỏ
 * (đăng nhập thì thêm cả đơn đã mua). Đổi lựa chọn cookie / đăng nhập → tải lại gợi ý.
 */
export default function useCartRecommendations(items, { enabled = true, limit = 4 } = {}) {
  const ids = useMemo(() => [...new Set(items.map((i) => i.product))].sort(), [items]);
  const sizes = useMemo(() => [...new Set(items.map((i) => i.size).filter(Boolean))].sort(), [items]);
  const key = `${ids.join(',')}|${sizes.join(',')}`;
  const [state, setState] = useState({ products: [], strategy: null, key: null });
  const token = useAuthStore((s) => s.token);
  const [consentTick, setConsentTick] = useState(0);
  useEffect(() => {
    const onChange = () => setConsentTick((n) => n + 1);
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined; // giỏ trống vẫn gợi ý (bán chạy / theo sở thích nếu khách đồng ý cookie)
    let ignore = false;
    const reqKey = `${key}|${limit}`;
    const timer = setTimeout(() => {
      getCartRecommendationsAPI({ ids, sizes, limit, aid: personalizationId() })
        .then(({ data }) => { if (!ignore) setState({ products: data.products || [], strategy: data.strategy || null, key: reqKey }); })
        // gợi ý là phần phụ: lỗi thì im lặng, giữ kết quả cũ (đánh dấu đã xong để khung chờ không treo)
        .catch(() => { if (!ignore) setState((s) => ({ ...s, key: reqKey })); });
    }, 300);
    return () => { ignore = true; clearTimeout(timer); };
  }, [key, enabled, limit, token, consentTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const inCart = new Set(ids);
  const products = state.products.filter((p) => !inCart.has(p._id));
  // Đang chờ gợi ý cho giỏ MỚI mà danh sách hiện tại vừa bị lọc hết (khách thêm món gợi ý cuối cùng) → giữ khung chờ,
  // không ẩn khối rồi hiện lại (tránh phần tổng tiền bên dưới bị giật lên xuống)
  const pending = enabled && state.key !== `${key}|${limit}`;
  const refilling = pending && products.length === 0 && state.products.length > 0;
  return { products, strategy: state.strategy, refilling };
}
