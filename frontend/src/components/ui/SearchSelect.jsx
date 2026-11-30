"use client";
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

/** Bỏ dấu tiếng Việt: gõ "an nhon" vẫn ra "Phường An Nhơn". */
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

/**
 * Ô chọn có gõ tìm (thay <select> cho danh sách dài như tỉnh / phường xã).
 * Gõ để lọc (không cần dấu), ↑ ↓ để di chuyển, Enter để chọn, Esc để đóng.
 * Giữ `name` / `id` trên ô nhập để code cũ `querySelector([name=...]).focus()` vẫn chạy.
 *
 * options: mảng chuỗi (giá trị = nhãn). onChange(value) nhận chuỗi đã chọn.
 */
export default function SearchSelect({
  name, id, value, options, onChange, placeholder, emptyText, disabled = false,
  className = '', chevronClassName = 'right-0', ...rest // aria-invalid, aria-describedby… → gắn lên ô nhập
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const listId = useId();

  const filtered = useMemo(() => {
    const q = fold(query);
    return q ? options.filter((o) => fold(o).includes(q)) : options;
  }, [options, query]);

  // Mở danh sách: tô sẵn mục đang chọn
  const openList = () => {
    if (open) return;
    setActive(Math.max(0, options.indexOf(value)));
    setOpen(true);
  };

  // Cuộn theo mục đang tô khi bấm ↑ ↓
  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const close = () => { setOpen(false); setQuery(''); };
  const pick = (v) => { onChange(v); close(); };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { openList(); return; }
      const d = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => Math.min(Math.max(i + d, 0), filtered.length - 1));
    } else if (e.key === 'Enter') {
      if (!open) return;
      e.preventDefault(); // không submit form khi đang chọn
      if (filtered[active]) pick(filtered[active]);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      close();
    }
  };

  return (
    <div className="relative">
      <input
        {...rest}
        id={id}
        name={name}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        disabled={disabled}
        placeholder={open && value ? value : placeholder}
        value={open ? query : value}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onFocus={openList}
        onClick={openList}
        onBlur={close}
        onKeyDown={onKeyDown}
        className={`${className} pr-8 cursor-text`}
      />
      <ChevronDown size={14} className={`absolute top-1/2 -translate-y-1/2 text-[#6B6B6B] pointer-events-none transition-transform ${open ? 'rotate-180' : ''} ${chevronClassName}`} />
      {open && !disabled && (
        <ul id={listId} ref={listRef} role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto border border-[#E5E5E5] bg-white py-1 shadow-lg">
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-[12px] sm:text-sm text-[#6B6B6B]">{emptyText}</li>
          ) : filtered.map((o, i) => (
            <li key={o} role="option" aria-selected={o === value}
              // mousedown + preventDefault: chọn trước khi ô nhập bị blur (blur sẽ đóng danh sách)
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 text-[12px] sm:text-sm ${i === active ? 'bg-[#F5F5F5]' : ''} ${o === value ? 'font-medium text-[#111]' : 'text-[#333]'}`}>
              {o}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
