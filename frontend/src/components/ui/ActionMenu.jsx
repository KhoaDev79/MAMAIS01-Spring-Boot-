"use client";
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Nút "•••" mở danh sách thao tác (gom các thao tác phụ của 1 dòng bảng → dòng gọn, không xuống hàng).
 * Gắn vào <body> (portal) → không bị khung cuộn của bảng cắt mất. items: [{ label, onClick, danger }]
 */
export default function ActionMenu({ items, label = 'Thao tác khác' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const up = window.innerHeight - r.bottom < 220 && r.top > 220;
    setPos({ right: window.innerWidth - r.right, top: up ? undefined : r.bottom + 6, bottom: up ? window.innerHeight - r.top + 6 : undefined });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const onDown = (e) => { if (!btnRef.current?.contains(e.target) && !listRef.current?.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  if (!items.length) return null;
  return (
    <>
      <button ref={btnRef} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className={`h-8 w-8 inline-flex items-center justify-center border transition-colors ${open ? 'border-[#111] text-[#111]' : 'border-transparent text-[#6B6B6B] hover:border-[#E5E5E5] hover:text-[#111]'}`}>
        <svg width="14" height="4" viewBox="0 0 14 4" fill="currentColor" aria-hidden="true">
          <circle cx="2" cy="2" r="1.3" /><circle cx="7" cy="2" r="1.3" /><circle cx="12" cy="2" r="1.3" />
        </svg>
      </button>
      {open && pos && createPortal(
        <ul ref={listRef} role="menu" style={{ position: 'fixed', ...pos }}
          className="z-[80] min-w-[180px] bg-white border border-[#E5E5E5] shadow-[0_12px_32px_rgba(0,0,0,0.10)] py-1.5">
          {items.map((it) => (
            <li key={it.label} role="none">
              <button type="button" role="menuitem" onClick={() => { setOpen(false); it.onClick(); }}
                className={`w-full text-left px-4 py-2.5 text-[12px] transition-colors hover:bg-[#F5F5F5] ${it.danger ? 'text-[#B91C1C]' : 'text-[#111]'}`}>
                {it.label}
              </button>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </>
  );
}
