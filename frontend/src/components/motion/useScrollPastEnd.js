"use client";
import { useEffect, useRef } from 'react';

const WHEEL_PUSH = 160;   // tổng lực lăn chuột thêm (px) sau khi đã chạm đáy trang
const SWIPE_PUSH = 70;    // px vuốt lên trên điện thoại khi đã ở đáy
const BOTTOM = 4;         // px: coi như đã ở đáy trang

/**
 * Gọi `onPastEnd` khi khách đã ở ĐÁY trang mà vẫn tiếp tục kéo xuống (lăn chuột / vuốt / phím ↓ PageDown Space).
 * Cần "đẩy thêm" 1 chút (WHEEL_PUSH) để không chuyển trang ngoài ý muốn chỉ vì quán tính khi vừa chạm đáy.
 */
export default function useScrollPastEnd(onPastEnd) {
  const cb = useRef(onPastEnd);
  useEffect(() => { cb.current = onPastEnd; });

  useEffect(() => {
    let push = 0;
    let arrivedAt = 0;
    let fired = false;
    let touchY = null;

    const atBottom = () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - BOTTOM;
    const fire = () => { if (!fired) { fired = true; cb.current?.(); } };

    const onWheel = (e) => {
      if (e.deltaY <= 0 || !atBottom()) { push = 0; arrivedAt = 0; return; }
      if (!arrivedAt) { arrivedAt = Date.now(); return; }       // vừa chạm đáy: bỏ qua quán tính của lần lăn này
      if (Date.now() - arrivedAt < 350) return;
      push += e.deltaY;
      if (push >= WHEEL_PUSH) fire();
    };
    const onTouchStart = (e) => { touchY = atBottom() ? e.touches[0]?.clientY ?? null : null; };
    const onTouchEnd = (e) => {
      if (touchY === null) return;
      const dy = touchY - (e.changedTouches[0]?.clientY ?? touchY);
      touchY = null;
      if (dy >= SWIPE_PUSH && atBottom()) fire();
    };
    const onKey = (e) => {
      if (!['ArrowDown', 'PageDown', ' '].includes(e.key) || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      if (atBottom()) fire();
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
}
