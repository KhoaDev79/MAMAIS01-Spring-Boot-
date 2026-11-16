'use client';

import { useSyncExternalStore } from 'react';

/**
 * Đơn vị hành chính Việt Nam SAU SÁP NHẬP 01/07/2025: 34 tỉnh / thành, bỏ cấp quận / huyện, 3.321 phường / xã / đặc khu.
 * Dữ liệu lưu sẵn trong website (public/data/vn-units-2025.json, ~25 KB khi nén) — không phụ thuộc trang ngoài.
 * Địa chỉ được lưu theo TÊN (tỉnh, phường) như trước; trường "district" để trống.
 */
const URL = '/data/vn-units-2025.json';

let provinces = null; // [{ c, n, w: [[code, name], ...] }]
let loading = null;
const listeners = new Set();
const EMPTY = [];

function load() {
  if (provinces || loading) return;
  loading = fetch(URL)
    .then((r) => r.json())
    .then((d) => { provinces = d.provinces || []; })
    .catch(() => { provinces = []; })
    .finally(() => { loading = null; listeners.forEach((l) => l()); });
}

const subscribe = (cb) => {
  listeners.add(cb);
  load();
  return () => listeners.delete(cb);
};
const snapshot = () => provinces || EMPTY;
const serverSnapshot = () => EMPTY;

/** Danh sách 34 tỉnh / thành (rỗng trong lúc đang tải). */
export function useVnProvinces() {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/** Tỉnh theo tên (null nếu không có — vd địa chỉ cũ ghi theo 63 tỉnh trước sáp nhập). */
export const findProvince = (list, name) => (name ? list.find((p) => p.n === name) || null : null);

/** Tên các phường / xã của 1 tỉnh. */
export const wardsOf = (province) => (province ? province.w.map(([, name]) => name) : []);

/** Địa chỉ có khớp đơn vị hành chính mới không (đủ tỉnh + phường hợp lệ). */
export const isCurrentAddress = (list, province, ward) => {
  const p = findProvince(list, province);
  return !!p && wardsOf(p).includes(ward);
};
