"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Ô chọn thả xuống tối giản (thay <select> mặc định của hệ điều hành — bảng xám, khác nhau trên mỗi máy).
 *
 * - variant "line" (cửa hàng): chữ in hoa + gạch chân mảnh + mũi tên.
 * - variant "box" (trang quản trị): ô viền mảnh cao 36px như các ô nhập khác.
 * - variant "pill" (thanh lọc cửa hàng): nút bo tròn viền xám nhạt cao 40px; rê / mở → viền đen. `prefix`: chữ xám
 *   đứng trước giá trị (vd "Sắp xếp:").
 * Bảng chọn nền trắng, viền mảnh; lựa chọn đang chọn in đậm + ✓. Gắn vào <body> (portal, vị trí cố định theo nút) →
 * không bị khung cuộn / bảng / modal cắt mất. Cuộn trang hoặc đổi cỡ cửa sổ → tự đóng.
 * Bàn phím: Enter / Space / ↓ mở; ↑ ↓ di chuyển; Enter chọn; Esc đóng.
 *
 * options: [{ value, label }] · value · onChange(value) · label (nhãn cho trình đọc màn hình) · placeholder
 */
export default function Dropdown({
  options, value, onChange, label, placeholder, prefix, variant = 'line', align = 'right', disabled = false, className = '',
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();

  const selectedIndex = options.findIndex((o) => String(o.value) === String(value ?? ''));
  const current = selectedIndex >= 0 ? options[selectedIndex] : null;

  const openList = () => { if (disabled) return; setActive(Math.max(0, selectedIndex)); setOpen(true); };
  const choose = (o) => { onChange(o.value); setOpen(false); btnRef.current?.focus(); };

  // Vị trí bảng chọn theo nút (tọa độ màn hình); bảng chọn ít nhất rộng bằng nút
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    const up = below < 260 && r.top > below; // gần đáy màn hình → mở lên trên
    setPos({
      top: up ? undefined : r.bottom + 6,
      bottom: up ? window.innerHeight - r.top + 6 : undefined,
      left: align === 'right' ? undefined : r.left,
      right: align === 'right' ? window.innerWidth - r.right : undefined,
      minWidth: Math.max(r.width, variant === 'box' ? 0 : 200),
    });
  }, [open, align, variant]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    const onDown = (e) => {
      if (btnRef.current?.contains(e.target) || listRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onScroll = (e) => { if (!listRef.current?.contains(e.target)) setOpen(false); };
    const onResize = () => setOpen(false);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const onKeyDown = (e) => {
    if (!open && ['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); openList(); return; }
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(options[active]); }
  };

  const box = variant === 'box';
  const pill = variant === 'pill';
  const btnClass = pill
    ? `h-10 px-5 flex items-center gap-2.5 rounded-full border bg-white text-[11px] font-medium uppercase tracking-[0.08em] transition-colors ${
      open ? 'border-[#111]' : 'border-[#DADADA] hover:border-[#111]'}`
    : box
    ? `w-full h-9 px-3 flex items-center justify-between gap-3 bg-white border text-[13px] text-left transition-colors ${
      open ? 'border-[#111]' : 'border-[#E5E5E5] hover:border-[#BDBDBD]'} disabled:bg-[#FAFAFA] disabled:text-[#9E9E9E] disabled:cursor-not-allowed`
    : 'flex items-center gap-3 border-b border-[#111] py-1 pl-0.5 text-[10px] sm:text-[11px] uppercase tracking-[0.04em]';

  return (
    <div className={`relative ${className}`}>
      <button ref={btnRef} type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-controls={listId}
        aria-label={label} onClick={() => (open ? setOpen(false) : openList())} onKeyDown={onKeyDown}
        className={`${btnClass} cursor-pointer`}>
        {prefix && <span className="hidden sm:inline whitespace-nowrap font-normal text-[#8A8A8A]">{prefix}</span>}
        <span className={`truncate whitespace-nowrap ${current ? 'text-[#111]' : 'text-[#9E9E9E]'}`}>{current ? current.label : placeholder}</span>
        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true"
          className={`shrink-0 text-[#111] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>
          <path d="M1 1l4 4 4-4" />
        </svg>
      </button>

      {open && pos && createPortal(
        <ul ref={listRef} id={listId} role="listbox" aria-label={label}
          style={{ position: 'fixed', top: pos.top, bottom: pos.bottom, left: pos.left, right: pos.right, minWidth: pos.minWidth }}
          className="z-[80] max-h-72 overflow-y-auto bg-white border border-[#E5E5E5] shadow-[0_12px_32px_rgba(0,0,0,0.10)] py-1.5">
          {options.map((o, i) => {
            const selected = i === selectedIndex;
            return (
              <li key={o.value} role="option" aria-selected={selected}
                onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o)}
                className={`flex items-center justify-between gap-6 px-4 py-2.5 cursor-pointer whitespace-nowrap transition-colors ${
                  box ? 'text-[13px]' : 'text-[11px] uppercase tracking-[0.04em]'} ${
                  i === active ? 'bg-[#F5F5F5]' : ''} ${selected ? 'text-[#111] font-medium' : 'text-[#6B6B6B]'}`}>
                <span>{o.label}</span>
                <span aria-hidden="true" className={`text-[10px] ${selected ? 'opacity-100' : 'opacity-0'}`}>✓</span>
              </li>
            );
          })}
        </ul>,
        document.body,
      )}
    </div>
  );
}
