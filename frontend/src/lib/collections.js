'use client';

import { useSyncExternalStore } from 'react';
import { getCollectionsAPI } from '@/api/collectionApi';

/**
 * Bộ sưu tập đang hiển thị (admin quản lý ở trang "Collections"), sắp theo thứ tự admin đặt.
 * Tải 1 lần, dùng chung cho menu COLLECTIONS và trang /collections.
 */
let list = null;
let loading = null;
const listeners = new Set();
const EMPTY = [];

function load() {
  if (list || loading) return;
  loading = getCollectionsAPI({})
    .then(({ data }) => {
      list = (data.collections || [])
        .filter((c) => c.active !== false && c.imageUrl)
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    })
    .catch(() => { list = []; })
    .finally(() => { loading = null; listeners.forEach((l) => l()); });
}

const subscribe = (cb) => {
  listeners.add(cb);
  load();
  return () => listeners.delete(cb);
};

/** Danh sách bộ sưu tập (rỗng trong lúc tải). */
export function useCollections() {
  return useSyncExternalStore(subscribe, () => list || EMPTY, () => EMPTY);
}

/**
 * Link khi khách bấm vào 1 bộ sưu tập: admin đặt link riêng thì dùng link đó; còn để mặc định ("/shop" / trống)
 * → trang Shop chỉ hiện sản phẩm thuộc bộ sưu tập này.
 */
export const collectionHref = (c) => (c?.link && c.link !== '/shop' ? c.link : `/shop?collection=${encodeURIComponent(c?._id || '')}`);

/** Đã tải xong chưa (để phân biệt "đang tải" với "chưa có bộ sưu tập"). */
export function useCollectionsLoaded() {
  return useSyncExternalStore(subscribe, () => list !== null, () => false);
}
