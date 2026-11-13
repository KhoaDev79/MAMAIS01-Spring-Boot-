'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Tải dữ liệu bất đồng bộ cho một trang / component.
 *
 * - `load` là hàm trả về Promise (bọc bằng useCallback; khi phụ thuộc như trang / bộ lọc đổi thì tải lại).
 * - `isLoading` được TÍNH RA (lần tải hiện tại chưa xong) nên không cần setState đồng bộ trong useEffect.
 * - Kết quả của lần tải cũ bị bỏ qua nếu đã có lần tải mới hơn (đổi trang / bộ lọc nhanh không hiện nhầm dữ liệu).
 * - `reload()` tải lại (ví dụ sau khi xóa / sửa), trong lúc tải vẫn giữ dữ liệu cũ trên màn hình.
 * - `setData(fn)` sửa trực tiếp dữ liệu đang hiển thị (ví dụ thay 1 dòng sau khi lưu) mà không tải lại.
 * - Lỗi: giữ dữ liệu cũ, trả `error`; việc báo lỗi (toast) do `load` tự xử lý.
 */
export function useAsyncData(load) {
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState({ load: null, reloadCount: -1, data: undefined, error: null });

  useEffect(() => {
    let ignore = false;
    load().then(
      (data) => { if (!ignore) setResult({ load, reloadCount, data, error: null }); },
      (error) => { if (!ignore) setResult((prev) => ({ load, reloadCount, data: prev.data, error })); },
    );
    return () => { ignore = true; };
  }, [load, reloadCount]);

  const reload = useCallback(() => setReloadCount((c) => c + 1), []);
  const setData = useCallback(
    (update) => setResult((prev) => ({ ...prev, data: typeof update === 'function' ? update(prev.data) : update })),
    []
  );

  return {
    data: result.data,
    error: result.error,
    isLoading: result.load !== load || result.reloadCount !== reloadCount,
    reload,
    setData,
  };
}
