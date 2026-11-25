"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useHasMounted } from '@/hooks/useHasMounted';

/**
 * Hộp thoại của trang tài khoản.
 * - Máy tính (≥ 640px): hộp nhỏ giữa màn hình.
 * - Điện thoại: bảng trượt từ dưới lên (bottom sheet), có thanh kéo, chừa vùng an toàn dưới đáy.
 * Đóng bằng Esc, bấm nền mờ, hoặc nút ✕. Khóa cuộn trang khi mở.
 */
export default function Sheet({ open, onClose, title, description, children, footer }) {
  const isDesktop = useMediaQuery('(min-width: 640px)', true);
  const mounted = useHasMounted();
  const titleId = useId();
  const { t } = useT();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!mounted) return null;

  const panelMotion = isDesktop
    ? { initial: { opacity: 0, y: 12, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 12, scale: 0.98 } }
    : { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4">
          <motion.div
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            {...panelMotion}
            transition={{ type: 'tween', duration: isDesktop ? 0.16 : 0.24, ease: 'easeOut' }}
            className="relative w-full sm:max-w-[440px] bg-white rounded-t-2xl sm:rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.18)] max-h-[90vh] flex flex-col"
          >
            <div className="sm:hidden flex justify-center pt-2.5">
              <span className="h-1 w-10 rounded-full bg-[#E5E5E5]" />
            </div>
            <div className="flex items-start justify-between gap-4 px-6 pt-4 sm:pt-6">
              <div>
                <h2 id={titleId} className="text-[12px] sm:text-base font-semibold text-[#111]">{title}</h2>
                {description && <p className="text-[12px] sm:text-[13px] text-[#6B6B6B] mt-1 leading-relaxed">{description}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('account.close')}
                className="-mr-2 -mt-1 h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-[#6B6B6B] hover:bg-[#F5F5F5] hover:text-[#111] transition-colors"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>
            <div className="px-6 pt-5 pb-2 overflow-y-auto">{children}</div>
            {footer && (
              <div className="px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex gap-3">{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/** Nút trong chân hộp thoại. `variant`: primary (đen) | secondary (xám) | danger (đỏ). */
export function SheetButton({ variant = 'primary', className = '', ...props }) {
  const styles = {
    primary: 'bg-[#111] text-white hover:bg-[#333] disabled:bg-[#D4D4D4] disabled:text-white',
    secondary: 'bg-[#F0F0F0] text-[#111] hover:bg-[#E5E5E5]',
    danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] disabled:bg-[#F3B4B4]',
  };
  return (
    <button
      type="button"
      className={`flex-1 h-12 rounded-xl text-[12px] sm:text-sm font-semibold transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...props}
    />
  );
}
