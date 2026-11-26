"use client";
import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * Ngăn kéo trượt từ phải (nền mờ, bấm nền để đóng) — dùng cho khung Lọc / Sắp xếp ở trang Shop và trang khuyến mãi.
 * Đang mở thì ẩn hộp chatbot để không đè lên.
 */
export default function SideDrawer({ open, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add('hide-chatbot');
    return () => document.body.classList.remove('hide-chatbot');
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}
            className="fixed inset-0 bg-black/30 z-[60]" />
          <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.3 }}
            className="fixed top-0 right-0 h-full w-[400px] max-w-full bg-white z-[70] flex flex-col shadow-2xl">
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
