/**
 * Đưa khách tới ô đang lỗi: cuộn ô vào giữa màn hình, focus, rung nhẹ 1 lần.
 * target: id của ô, phần tử DOM, hoặc ref ({ current }).
 */
export function focusInvalid(target) {
  if (typeof document === 'undefined' || !target) return;
  const el = typeof target === 'string' ? document.getElementById(target) : (target.current ?? target);
  if (!el || typeof el.focus !== 'function') return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // ô nằm ngoài màn hình (vd. form dài trên điện thoại) → cuộn tới; đã thấy thì không cuộn để khỏi giật
  const r = el.getBoundingClientRect();
  if (r.top < 80 || r.bottom > window.innerHeight - 40) el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  el.focus({ preventScroll: true });
  // ô ẩn (vd. ô nhập mã 6 số trong suốt) → rung khung bao ngoài
  const shakeEl = el.dataset.shakeTarget ? el.closest(el.dataset.shakeTarget) || el : el;
  shakeEl.classList.remove('field-shake');
  void shakeEl.offsetWidth; // chạy lại animation nếu bấm gửi nhiều lần
  shakeEl.classList.add('field-shake');
  shakeEl.addEventListener('animationend', () => shakeEl.classList.remove('field-shake'), { once: true });
}
