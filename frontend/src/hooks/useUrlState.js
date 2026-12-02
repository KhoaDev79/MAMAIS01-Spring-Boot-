"use client";

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

/** Đọc 1 giá trị từ query theo kiểu của giá trị mặc định (số / mảng / chuỗi). */
function parse(raw, fallback) {
  if (raw == null || raw === '') return fallback;
  if (typeof fallback === 'number') {
    const n = Number(raw);
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback;
  }
  if (Array.isArray(fallback)) return raw.split(',').filter(Boolean);
  return raw;
}

function serialize(value) {
  return Array.isArray(value) ? value.join(',') : String(value);
}

function isDefault(value, fallback) {
  return serialize(value) === serialize(fallback);
}

/**
 * Nhiều giá trị state được giữ trên URL (?page=2&status=pending): tải lại trang (F5), bấm quay lại hay gửi link
 * cho người khác vẫn giữ nguyên trang / bộ lọc. Giá trị bằng mặc định thì không ghi lên URL cho gọn.
 *
 * State React vẫn là nguồn chính (ô nhập liệu gõ mượt, không giật con trỏ); URL chỉ được cập nhật theo bằng
 * history.replaceState — không thêm mục lịch sử, Next.js tự đồng bộ với useSearchParams.
 * Component dùng hook phải nằm trong <Suspense> (yêu cầu của useSearchParams khi build).
 */
export function useUrlParams(defaults) {
  const searchParams = useSearchParams();
  const [values, setValues] = useState(() => {
    const out = {};
    for (const [key, fallback] of Object.entries(defaults)) out[key] = parse(searchParams.get(key), fallback);
    return out;
  });

  const signature = JSON.stringify(values);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, fallback] of Object.entries(defaults)) {
      const value = values[key];
      if (value == null || isDefault(value, fallback)) params.delete(key);
      else params.set(key, serialize(value));
    }
    const query = params.toString();
    const next = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(window.history.state, '', next);
    }
    // defaults là hằng số do trang truyền vào; chỉ chạy lại khi giá trị đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return [values, setValues];
}

/** Một giá trị giữ trên URL — dùng như useState: const [page, setPage] = useUrlState('page', 1). */
export function useUrlState(key, fallback) {
  const [values, setValues] = useUrlParams({ [key]: fallback });
  const setValue = (next) => setValues((prev) => ({
    ...prev,
    [key]: typeof next === 'function' ? next(prev[key]) : next,
  }));
  return [values[key], setValue];
}
