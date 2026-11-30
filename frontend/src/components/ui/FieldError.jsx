import { AlertCircle } from 'lucide-react';

/** Dòng báo lỗi dưới 1 ô nhập: icon + chữ đỏ, trượt nhẹ khi hiện. Không có nội dung → không vẽ gì. */
export default function FieldError({ id, children, className = '' }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className={`field-error ${className}`}>
      <AlertCircle size={14} strokeWidth={2} aria-hidden="true" className="shrink-0 mt-px" />
      <span>{children}</span>
    </p>
  );
}
