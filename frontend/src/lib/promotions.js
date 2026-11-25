'use client';

import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getActivePromotionsAPI } from '@/api/promotionApi';

/**
 * Chương trình khuyến mãi đang chạy (Navbar, thanh chữ chạy trang chủ). Dữ liệu do admin đặt ở Admin → Promotions.
 *
 * - Server (layout gốc) tải sẵn → menu hiện đúng ngay khi trang mở, không nhấp nháy.
 * - Không gọi API liên tục: hẹn giờ ĐÚNG lúc có chương trình bắt đầu / kết thúc (`nextChangeAt` do server trả) rồi hỏi
 *   lại 1 lần → chương trình hết giờ thì mục menu + thanh chữ tự biến mất dù khách vẫn đang mở trang.
 * - Quay lại tab sau ≥ 1 phút (máy ngủ làm lệch hẹn giờ) → hỏi lại 1 lần.
 */
const EMPTY = { promotions: [], nextChangeAt: null };
const PromotionsContext = createContext(EMPTY);
const MAX_TIMEOUT = 2_147_483_647; // setTimeout tối đa ~24,8 ngày

const normalize = (data) => ({ promotions: data?.promotions || [], nextChangeAt: data?.nextChangeAt || null });

export function PromotionsProvider({ initial, children }) {
  // initial === undefined: server không lấy được (backend chậm) → tải ở trình duyệt
  const [state, setState] = useState(() => (initial ? normalize(initial) : EMPTY));
  const lastFetch = useRef(0);

  const refresh = useCallback(() => {
    lastFetch.current = Date.now();
    return getActivePromotionsAPI()
      .then(({ data }) => setState(normalize(data)))
      .catch(() => { /* giữ dữ liệu cũ; lần hẹn giờ / quay lại tab sau sẽ thử lại */ });
  }, []);

  useEffect(() => {
    if (initial === undefined) refresh();
    else lastFetch.current = Date.now();
  }, [initial, refresh]);

  useEffect(() => {
    if (!state.nextChangeAt) return undefined;
    const ms = new Date(state.nextChangeAt).getTime() - Date.now() + 1000; // +1 giây: chắc chắn server đã qua mốc
    const timer = setTimeout(refresh, Math.min(Math.max(ms, 1000), MAX_TIMEOUT));
    return () => clearTimeout(timer);
  }, [state.nextChangeAt, refresh]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFetch.current > 60_000) refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  return createElement(PromotionsContext.Provider, { value: state }, children);
}

/** { promotions: [{ id, slug, name, headline, marqueeText, discountType, discountValue, ... }], nextChangeAt } */
export const usePromotions = () => useContext(PromotionsContext);

export const promotionHref = (p) => `/promotions/${p.slug}`;

/** Nội dung thanh chữ chạy: chữ admin nhập; chưa nhập → "TÊN GIẢM X%" / "TÊN ƯU ĐÃI ĐẶC BIỆT". */
export const marqueeText = (p, t) => {
  if (p.marqueeText) return p.marqueeText;
  const offer = p.discountType === 'PERCENT' ? t('promo.offerPercent', { n: p.discountValue }) : t('promo.offerSpecial');
  return `${p.name} ${offer}`.toUpperCase();
};
