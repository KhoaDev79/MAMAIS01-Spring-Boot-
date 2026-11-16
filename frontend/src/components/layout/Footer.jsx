"use client";
import Link from 'next/link';
import Logo from '../ui/Logo.jsx';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';
import { useState, useEffect, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

const FooterDropdown = ({ title, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="flex items-center gap-1.5 py-2 text-xs md:text-[13px] tracking-normal uppercase text-[#111] hover:text-[#6B6B6B] transition-colors font-bold"
      >
        <span>{title}</span>
      </button>
      <AnimatePresence>
        {isOpen && (
           <motion.div 
             initial={{opacity: 0, y: 10}} 
             animate={{opacity: 1, y: 0}} 
             exit={{opacity: 0, y: 10}} 
             className="absolute bottom-full left-0 md:left-auto md:right-0 mb-2 min-w-[220px] bg-white border border-[#E5E5E5] p-5 shadow-2xl z-50 text-left"
           >
             {children}
           </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const subscribeNothing = () => () => {};
const readGuestMode = () => {
  try {
    return window.location.pathname.includes('guestMode=true') || localStorage.getItem('guestMode') === 'true';
  } catch {
    return false;
  }
};

const Footer = () => {
  // Chế độ khách (đọc trên trình duyệt; trên server = false như trước)
  const isGuestMode = useSyncExternalStore(subscribeNothing, readGuestMode, () => false);
  const [email, setEmail] = useState('');

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!email) {
      toast.error('Vui lòng nhập địa chỉ email.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      toast.error('Địa chỉ email không hợp lệ.');
      return;
    }
    
    toast.success('Đăng ký thành công! Bạn sẽ nhận được các thông tin mới nhất từ MAMAIS01.', {
      style: {
        borderRadius: '0',
        background: '#111',
        color: '#fff',
        fontSize: '12px',
        letterSpacing: '0.05em'
      }
    });
    setEmail('');
  };

  const currentYear = new Date().getFullYear();
  const socials = [
    { name: 'Facebook', icon: '/facebook-svgrepo-com.svg', url: 'https://www.facebook.com/minh.khoa.908020/' },
    { name: 'Instagram', icon: '/instagram-1-svgrepo-com.svg', url: 'https://www.instagram.com/_oow.kah?igsh=MzlwYXp3YjRhejZo&utm_source=qr' },
    { name: 'TikTok', icon: '/tiktok-svgrepo-com.svg', url: 'https://www.tiktok.com/@_oow.kah?_r=1&_t=ZS-97hxiIRSJ76' },
  ];

  if (isGuestMode) return null;

  return (
    <footer className="bg-white">
      <div className="w-full px-2 sm:px-4 pt-4 pb-2">
        <div className="flex flex-col md:flex-row justify-start items-start gap-8">
          
          {/* Horizontal Menus */}
          <div className="w-full flex flex-wrap justify-start gap-x-4 lg:gap-x-8 gap-y-4">
            <Link href="/social" className="flex items-center gap-1.5 py-2 text-xs md:text-[13px] tracking-normal uppercase text-[#111] hover:text-[#6B6B6B] transition-colors font-bold">
              SOCIAL
            </Link>
            <Link href="/contact" className="flex items-center gap-1.5 py-2 text-xs md:text-[13px] tracking-normal uppercase text-[#111] hover:text-[#6B6B6B] transition-colors font-bold">
              CONTACT
            </Link>
            {/* Đổi / rút lại đồng ý cookie bất cứ lúc nào (Nghị định 13/2023) */}
            <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))}
              className="flex items-center gap-1.5 py-2 text-xs md:text-[13px] tracking-normal uppercase text-[#111] hover:text-[#6B6B6B] transition-colors font-bold">
              COOKIE
            </button>
            <Link href="/privacy" className="flex items-center gap-1.5 py-2 text-xs md:text-[13px] tracking-normal uppercase text-[#111] hover:text-[#6B6B6B] transition-colors font-bold">
              PRIVACY
            </Link>
          </div>

        </div>


      </div>
    </footer>
  );
};

export default Footer;
