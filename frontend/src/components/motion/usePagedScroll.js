"use client";
import { useEffect } from 'react';

const WHEEL_THRESHOLD = 24;   // bỏ qua rung nhẹ của trackpad
const SWIPE_THRESHOLD = 40;   // px vuốt tối thiểu trên điện thoại
const LOCK_MS = 1050;         // khóa trong lúc trượt + nuốt quán tính trackpad
const ALIGN = 4;              // px: coi như đang đứng đúng đầu 1 trang

/**
 * Cuộn theo TỪNG TRANG cho các phần tử `selector` (mỗi phần tử cao đúng 1 màn hình): 1 lần lăn chuột / vuốt /
 * phím ↓ PageDown Space = trượt mượt sang đúng trang kế. Ngoài vùng các trang: cuộn bình thường.
 * - Ở trang đầu mà cuộn lên → trả lại cuộn tự do (quay về phần phía trên).
 * - Ở trang cuối mà cuộn xuống → trả lại cuộn tự do (xuống chân trang).
 * Bật "giảm chuyển động" → vẫn chuyển trang nhưng nhảy thẳng, không trượt.
 * `graceMs`: vừa vào trang thì bỏ qua thao tác cuộn trong khoảng này (quán tính từ trang trước).
 */
export default function usePagedScroll(selector, { enabled = true, graceMs = 0 } = {}) {
  useEffect(() => {
    if (!enabled) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lockedUntil = Date.now() + graceMs;
    let wheelSum = 0;
    let wheelTimer = 0;
    let touchY = null;

    const tops = () => [...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect().top + window.scrollY);

    /** Trang đích khi cuộn theo `dir` (1 xuống, -1 lên); null = để trình duyệt cuộn bình thường. */
    const target = (dir) => {
      const list = tops();
      if (!list.length) return null;
      const y = window.scrollY;
      const first = list[0];
      const last = list[list.length - 1];
      if (y < first - ALIGN || y > last + ALIGN) return null;            // ngoài vùng các trang
      const at = list.findIndex((t) => Math.abs(t - y) <= ALIGN);
      if (at === -1) {                                                    // đang lưng chừng giữa 2 trang
        return dir > 0 ? list.find((t) => t > y) ?? null : [...list].reverse().find((t) => t < y) ?? null;
      }
      const next = at + dir;
      if (next < 0 || next >= list.length) return null;                   // trang đầu → lên / trang cuối → xuống
      return list[next];
    };

    const go = (top) => {
      lockedUntil = Date.now() + (reduce ? 300 : LOCK_MS);
      window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    };

    const onWheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; // phóng to / cuộn ngang
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      if (Date.now() < lockedUntil) {                                     // đang trượt: nuốt quán tính trong vùng trang
        if (target(dir) !== null || tops().some((t) => Math.abs(t - window.scrollY) < window.innerHeight)) e.preventDefault();
        return;
      }
      const top = target(dir);
      if (top === null) return;
      e.preventDefault();
      wheelSum += e.deltaY;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { wheelSum = 0; }, 160);
      if (Math.abs(wheelSum) >= WHEEL_THRESHOLD) { wheelSum = 0; go(top); }
    };

    const onTouchStart = (e) => { touchY = e.touches[0]?.clientY ?? null; };
    const onTouchMove = (e) => {
      if (touchY === null) return;
      const dy = touchY - (e.touches[0]?.clientY ?? touchY);
      if (Math.abs(dy) < 6) return;
      if (Date.now() < lockedUntil || target(Math.sign(dy)) !== null) e.preventDefault();
    };
    const onTouchEnd = (e) => {
      if (touchY === null) return;
      const dy = touchY - (e.changedTouches[0]?.clientY ?? touchY);
      touchY = null;
      if (Math.abs(dy) < SWIPE_THRESHOLD || Date.now() < lockedUntil) return;
      const top = target(Math.sign(dy));
      if (top !== null) go(top);
    };

    const KEYS = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 };
    const onKey = (e) => {
      const dir = KEYS[e.key];
      const tag = document.activeElement?.tagName;
      if (!dir || e.shiftKey && e.key === ' ' || /INPUT|TEXTAREA|SELECT/.test(tag) || document.activeElement?.isContentEditable) return;
      const top = target(dir);
      if (top === null) return;
      e.preventDefault();
      if (Date.now() >= lockedUntil) go(top);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKey);
      clearTimeout(wheelTimer);
    };
  }, [selector, enabled, graceMs]);
}
