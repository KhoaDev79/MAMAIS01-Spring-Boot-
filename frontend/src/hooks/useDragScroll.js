'use client';
import { useEffect, useRef } from 'react';

/** Kéo bằng chuột cho 1 khung cuộn ngang (điện thoại dùng vuốt gốc của trình duyệt), có quán tính khi thả. */
export function useDragScroll(ref) {
  const dragged = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let down = false; let startX = 0; let startLeft = 0; let lastX = 0; let lastT = 0; let v = 0; let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const release = () => el.classList.remove('is-dragging');
    const glide = () => {
      v *= 0.94;
      el.scrollLeft -= v * 16;
      if (Math.abs(v) > 0.03) raf = requestAnimationFrame(glide); else { raf = 0; release(); }
    };
    const onDown = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      stop();
      down = true; dragged.current = false;
      startX = lastX = e.clientX; startLeft = el.scrollLeft; lastT = performance.now(); v = 0;
    };
    const onMove = (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!dragged.current && Math.abs(dx) > 5) { dragged.current = true; el.classList.add('is-dragging'); }
      if (!dragged.current) return;
      const now = performance.now();
      v = (e.clientX - lastX) / Math.max(1, now - lastT);
      lastX = e.clientX; lastT = now;
      el.scrollLeft = startLeft - dx;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      if (!dragged.current) return;
      if (Math.abs(v) > 0.1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) raf = requestAnimationFrame(glide);
      else release();
    };
    // vừa kéo xong thì không tính là bấm vào sản phẩm
    const onClick = (e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('click', onClick, true);
    return () => {
      stop();
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('click', onClick, true);
    };
  }, [ref]);
}
