"use client";
import Link from 'next/link';
import Logo from '../ui/Logo.jsx';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

const FooterDropdown = ({ title, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="flex items-center gap-1.5 py-2 text-[10px] tracking-normal uppercase text-[#111] hover:text-[#6B6B6B] transition-colors"
      >
        <span>{title}</span>
        <motion.svg 
          animate={{ rotate: isOpen ? 180 : 0 }} 
          width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
        >
          <polyline points="6 9 12 15 18 9"></polyline>
        </motion.svg>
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

const Footer = () => {
  const [isClient, setIsClient] = useState(false);
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [email, setEmail] = useState('');

  useEffect(() => {
    setIsClient(true);
    setIsGuestMode(window.location.pathname.includes('guestMode=true') || localStorage.getItem('guestMode') === 'true');
  }, []);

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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
          
          {/* Left: Newsletter */}
          <div className="w-full md:w-1/3">
            <h4 className="text-[13px] md:text-[14px] font-normal text-[#111] mb-0 leading-none">Join the Conversation</h4>
            <form onSubmit={handleSubscribe} className="relative max-w-[280px]">
              <input
                type="email"
                placeholder="EMAIL ADDRESS"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent border-0 border-b border-[#111] px-0 pt-1 pb-2 text-[10px] text-[#111] uppercase tracking-normal placeholder-[#D4D4D4] focus:outline-none focus:ring-0 transition-colors"
                suppressHydrationWarning
              />
              <button type="submit" suppressHydrationWarning className="absolute right-0 top-1/2 -translate-y-1/2 text-[#111] hover:text-[#6B6B6B] transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              </button>
            </form>
          </div>

          {/* Right: Horizontal Menus */}
          <div className="w-full md:w-2/3 flex flex-wrap md:justify-end md:pr-12 lg:pr-20 gap-x-8 gap-y-4">
            
            <FooterDropdown title="SOCIAL">
              <div className="flex flex-col gap-4 text-[#6B6B6B] text-[11px] uppercase tracking-normal">
                {socials.map((social) => (
                  <div key={social.name} className="flex items-center">
                    <a href={social.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-[#111] transition-colors duration-150 group">
                      <img src={social.icon} alt={social.name} className="w-4 h-4 transition-transform duration-150 group-hover:scale-110" />
                      <span>{social.name}</span>
                    </a>
                  </div>
                ))}
              </div>
            </FooterDropdown>

            <FooterDropdown title="NAVIGATION">
              <ul className="flex flex-col gap-3">
                {[
                  { to: '/', label: 'Home' },
                  { to: '/about', label: 'About' },
                  { to: '/shop', label: 'Shop' },
                  { to: '/auth', label: 'Account' },
                ].map((link) => (
                  <li key={link.to}>
                    <Link href={link.to} className="block text-[11px] text-[#6B6B6B] hover:text-[#111] uppercase tracking-normal transition-colors duration-150">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </FooterDropdown>

            <FooterDropdown title="CONTACT">
              <ul className="space-y-4">
                <li>
                  <span className="text-[10px] uppercase tracking-normal text-[#6B6B6B] block mb-1">
                    Address:
                  </span>
                  <span className="text-[11px] text-[#111] leading-relaxed">
                    496/32/15 Dương Quảng Hàm<br />
                    Phường An Nhơn, Quận Gò Vấp<br />
                    TP.HCM
                  </span>
                </li>
                <li>
                  <span className="text-[10px] uppercase tracking-normal text-[#6B6B6B] block mb-1">
                    Hotline:
                  </span>
                  <a href="tel:+84387466222" className="text-[11px] text-[#111] hover:text-[#6B6B6B] transition-colors duration-150">
                    +84 387 466 222
                  </a>
                </li>
              </ul>
            </FooterDropdown>

          </div>

        </div>

        {/* Bottom Bar */}
        <div className="mt-4 flex justify-center items-center text-[9px] text-[#6B6B6B] uppercase tracking-normal">
          <p>&copy; {currentYear} MAMAIS01. ALL RIGHTS RESERVED.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
