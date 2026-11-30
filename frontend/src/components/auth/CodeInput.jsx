"use client";
import { forwardRef, useState } from 'react';

/**
 * Ô nhập mã 6 số dạng 6 ô gạch dưới (mỗi ô 1 số), cùng phong cách gạch chân của các form đăng nhập.
 *
 * Bên dưới là MỘT ô <input> thật (trong suốt, phủ lên 6 ô hiển thị) thay vì 6 input riêng, để giữ đúng các hành vi
 * mà 6 input rời hay làm hỏng: dán cả mã 1 lần, iPhone / Android tự điền mã từ Mail / SMS (autocomplete="one-time-code"),
 * xóa lùi / di chuyển tự nhiên, trình đọc màn hình đọc được như 1 ô nhập.
 */
const CodeInput = forwardRef(function CodeInput({ id, value, onChange, disabled, length = 6, label, invalid = false, describedBy }, ref) {
  const [focused, setFocused] = useState(false);
  const digits = value.split('');
  const active = Math.min(value.length, length - 1); // ô đang nhập (đủ số thì ở ô cuối)

  return (
    <div className="relative code-input">
      <input
        ref={ref}
        id={id}
        aria-label={label}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        data-shake-target=".code-input" /* ô thật trong suốt → khi lỗi rung cả hàng 6 ô */
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        // phủ kín 6 ô, chữ trong suốt: bấm vào ô nào cũng nhập được; con trỏ thật ẩn (ô đang nhập tự vẽ con trỏ)
        className="absolute inset-0 w-full h-full opacity-0 text-base cursor-text disabled:cursor-not-allowed z-10"
      />
      <div className={`grid gap-3 sm:gap-4 ${disabled ? 'opacity-60' : ''}`} style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }} aria-hidden="true">
        {Array.from({ length }, (_, i) => {
          const isActive = focused && i === active && value.length < length;
          const filled = Boolean(digits[i]);
          return (
            <div
              key={i}
              className={`h-14 flex items-end justify-center pb-2 border-b transition-colors ${
                invalid ? 'border-[#DC2626]' : isActive || filled ? 'border-[#111]' : 'border-[#8A8A8A]'
              } ${invalid ? 'border-b-2' : ''} ${isActive ? 'border-b-2' : ''}`}
            >
              {filled ? (
                <span className="text-[16px] sm:text-2xl font-medium text-[#111] leading-none">{digits[i]}</span>
              ) : isActive ? (
                <span className="w-px h-6 bg-[#111] animate-pulse" />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
});

export default CodeInput;
