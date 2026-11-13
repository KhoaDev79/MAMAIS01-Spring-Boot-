"use client";
import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import Logo from '@/components/ui/Logo';

const subscribeNothing = () => () => {};
const readHasSeen = () => {
  try { return localStorage.getItem('hasSeenWelcome') !== null; } catch { return true; }
};

const WelcomeModal = ({ isLoading }) => {
  // Đã xem lời chào chưa (đọc localStorage trên trình duyệt; trên server coi như đã xem → không vẽ)
  const hasSeen = useSyncExternalStore(subscribeNothing, readHasSeen, () => true);
  const [dismissed, setDismissed] = useState(false);
  const isVisible = !hasSeen && !dismissed;

  const handleClose = () => {
    setDismissed(true);
    try { localStorage.setItem('hasSeenWelcome', 'true'); } catch { /* trình duyệt chặn lưu trữ */ }
  };

  // Auto close: Wait 1500ms after isLoading is false before closing
  useEffect(() => {
    if (!isLoading && isVisible) {
      const timer = setTimeout(() => {
        handleClose();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isLoading, isVisible]);

  if (!isVisible) return null;

  return (
    <AnimatePresence>
      {isVisible && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          {/* Overlay */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={handleClose}
          />

          {/* Modal Content */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.3 }}
            className="relative w-full max-w-[400px] md:max-w-[500px] lg:max-w-[600px] bg-white shadow-2xl flex flex-col"
          >
            {/* Top accent */}
            <div className="h-[2px] bg-[#111] w-full" />

            <div className="py-8 md:py-12 lg:py-14 flex flex-col items-center w-full">
              {/* Top Section with Padding */}
              <div className="px-8 md:px-12 lg:px-16 flex flex-col items-center text-center w-full">
                {/* Logo */}
                <Logo size="xl" className="mb-6" />

                {/* Headline */}
                <h2 
                  className="text-2xl md:text-3xl lg:text-4xl uppercase mb-3 text-[#111]"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  GOOD THINGS TAKE TIME.
                </h2>

                {/* Subtext */}
                <p className="text-[10px] md:text-[11px] lg:text-xs uppercase tracking-normal text-[#6B6B6B] mb-8 lg:mb-10">
                  Đang chuẩn bị trải nghiệm...
                </p>
              </div>

              {/* Progress bar (Full Width - Outside of px padding) */}
              <div className="w-full h-[1px] md:h-[2px] bg-[#F0F0F0] mb-8 lg:mb-10 relative overflow-hidden">
                <motion.div 
                  className="absolute left-0 top-0 bottom-0 bg-[#111]"
                  initial={{ width: '0%' }}
                  animate={{ width: isLoading ? '85%' : '100%' }}
                  transition={
                    isLoading 
                      ? { duration: 12, ease: "easeInOut" } 
                      : { duration: 0.3 }
                  }
                />
              </div>

              {/* Bottom Section with Padding */}
              <div className="px-8 md:px-12 lg:px-16 flex flex-col items-center w-full text-center">
                {/* CTA Button */}
                <button
                  onClick={handleClose}
                  className={`w-full py-3.5 md:py-4 px-4 text-[11px] md:text-xs font-medium tracking-normal uppercase transition-all duration-300 flex items-center justify-center gap-2 ${
                    isLoading 
                      ? 'bg-[#F5F5F5] text-[#6B6B6B] cursor-wait' 
                      : 'bg-[#111] text-white hover:bg-black'
                  }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 size={12} className="animate-spin md:w-4 md:h-4" />
                      ĐANG TẢI...
                    </>
                  ) : (
                    'KHÁM PHÁ NGAY'
                  )}
                </button>

                {/* Skip Button */}
                <div className="w-full mt-5 lg:mt-6 flex justify-center">
                  <button 
                    onClick={handleClose}
                    className="text-[10px] md:text-[11px] lg:text-xs uppercase tracking-normal text-[#999] hover:text-[#111] transition-all duration-300 relative after:content-[''] after:absolute after:w-full after:scale-x-0 after:h-[1px] after:bottom-0 after:left-0 after:bg-[#111] after:origin-bottom-right hover:after:scale-x-100 hover:after:origin-bottom-left"
                  >
                    Bỏ qua
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom layout / Footer */}
            <div className="w-full border-t border-[#F5F5F5] py-3.5 md:py-4 flex justify-center bg-[#FAFAFA]/50">
              <span className="text-[9px] md:text-[10px] tracking-normal text-[#C0C0C0] uppercase font-light">
                SS26 COLLECTION
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default WelcomeModal;
