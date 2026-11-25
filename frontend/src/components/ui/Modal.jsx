"use client";
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect } from 'react';

const Modal = ({ isOpen, onClose, title, children, size = 'md' }) => {
  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    '2xl': 'max-w-5xl',
    '3xl': 'max-w-6xl',
    '4xl': 'max-w-7xl',
  };

  // Close on ESC key
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    if (isOpen) document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  // Prevent body scroll
  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/50"
            onClick={onClose}
          />
          {/* Modal panel */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.15 }}
            className={`relative w-full ${sizes[size]} bg-white overflow-hidden`}
            style={{ border: '1px solid #E5E5E5' }}
          >
            {/* Header */}
            {title && (
              <div className="flex items-center justify-between px-5 sm:px-6 py-3 sm:py-4" style={{ borderBottom: '1px solid #E5E5E5' }}>
                <h2 className="text-[11px] sm:text-sm font-semibold text-[#111]">{title}</h2>
                <button
                  onClick={onClose}
                  className="text-[#6B6B6B] hover:text-[#111] transition-colors p-1 text-[12px] sm:text-sm"
                >
                  ✕
                </button>
              </div>
            )}
            {/* Content */}
            <div className="px-5 sm:px-6 py-4 sm:py-5 max-h-[80vh] overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default Modal;
