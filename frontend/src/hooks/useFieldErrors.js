"use client";
import { useCallback, useEffect, useState } from 'react';
import { focusInvalid } from '@/utils/fieldErrors';

/**
 * Lỗi theo từng ô của 1 form.
 *  - show({ email: 'Email không hợp lệ', phone: '…' }) → hiện lỗi dưới từng ô, focus + cuộn tới ô lỗi ĐẦU TIÊN
 *    (thứ tự key = thứ tự ô trên form). Trả về true nếu không có lỗi nào.
 *  - clear('email') khi khách sửa ô đó · reset() xóa hết.
 *  - field('email') → { id, 'aria-invalid', 'aria-describedby' } gắn lên <input>;
 *    errorId('email') → id cho <FieldError> (trình đọc màn hình đọc lỗi khi focus ô).
 * Id ô = `${prefix}-${tên}` (prefix để 2 form trên cùng 1 trang không trùng id).
 */
export default function useFieldErrors(prefix) {
  const [state, setState] = useState({ errors: {}, focus: null, tick: 0 });
  const idOf = useCallback((name) => `${prefix}-${name}`, [prefix]);

  // Focus SAU khi đã vẽ lại (ô có thể vừa hết disabled khi API trả lỗi)
  useEffect(() => {
    if (state.focus) focusInvalid(idOf(state.focus));
  }, [state.tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const show = useCallback((errs) => {
    const entries = Object.entries(errs).filter(([, msg]) => msg);
    setState((s) => ({ errors: Object.fromEntries(entries), focus: entries[0]?.[0] ?? null, tick: s.tick + 1 }));
    return entries.length === 0;
  }, []);

  const clear = useCallback((name) => {
    setState((s) => {
      if (!s.errors[name]) return s;
      const errors = { ...s.errors };
      delete errors[name];
      return { ...s, errors, focus: null };
    });
  }, []);

  const reset = useCallback(() => setState((s) => (Object.keys(s.errors).length ? { ...s, errors: {}, focus: null } : s)), []);

  const { errors } = state;
  const errorId = (name) => `${idOf(name)}-error`;
  const field = (name) => ({
    id: idOf(name),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? errorId(name) : undefined,
  });

  return { errors, show, clear, reset, field, errorId, idOf };
}
