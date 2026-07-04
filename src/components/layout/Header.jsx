"use client";
import Link from 'next/link';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';;
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Hand, Settings, ShoppingCart } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import useCart from '@/hooks/useCart';
import UserMenu from '@/components/layout/UserMenu';
import Logo from '../ui/Logo.jsx';
import Modal from '@/components/ui/Modal';
import { getProductsAPI } from '@/api/productApi';
import { formatVND } from '@/utils/formatCurrency';

const Header = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const { totalQty, toggleCart } = useCart();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const location = usePathname();
  const router = useRouter();
  const searchRef = useRef(null);

  useEffect(() => {
    setIsMounted(true);
    if (document.cookie.includes('guestMode=true')) {
      setIsGuestMode(true);
      if (!sessionStorage.getItem('guestWelcomeShown')) {
        setShowGuestModal(true);
        sessionStorage.setItem('guestWelcomeShown', 'true');
      }
    }
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchOpen(false);
      router.push(`/shop?search=${encodeURIComponent(searchQuery)}`);
      setSearchQuery('');
    }
  };

  // Live search debounced
  useEffect(() => {
    if (searchQuery.trim().length >= 2) {
      setIsSearching(true);
      const timer = setTimeout(async () => {
        try {
          const { data } = await getProductsAPI({ search: searchQuery.trim(), limit: 5 });
          setSearchResults(data.products || []);
        } catch (err) {
          console.error(err);
        } finally {
          setIsSearching(false);
        }
      }, 400);
      return () => clearTimeout(timer);
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  // Check if we are on the homepage
  const isHomePage = location === '/';

  // Handle scroll to change nav appearance
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMobileMenuOpen]);

  const navLinks = [
    { to: '/shop', label: 'SHOP' },
    { to: '/about', label: 'ABOUT' },
  ];

  // Determine styles based on scroll position and route
  const isTransparent = isHomePage && !isScrolled;
  const navBg = isTransparent ? 'bg-transparent border-transparent' : 'bg-white border-gray-200';
  const textColor = isTransparent ? 'text-white' : 'text-black';
  const iconColor = isTransparent ? 'text-white' : 'text-black';
  const hoverColor = isTransparent ? 'hover:text-gray-300' : 'hover:text-black';
  const badgeBg = isTransparent ? 'bg-white' : 'bg-black';

  return (
    <>
      <Modal isOpen={showGuestModal} onClose={() => setShowGuestModal(false)}>
        <div className="p-6 text-center flex flex-col items-center">
          <div className="mb-6">
            <Logo variant="dark" size="lg" />
          </div>
          <div className="text-left text-sm text-[#111] space-y-4 mb-6 leading-relaxed">
            <p className="flex items-start gap-3">
              <Hand size={18} className="text-black shrink-0 mt-0.5" strokeWidth={2} />
              <span><strong>Xin chào!</strong> Bạn đang trải nghiệm website với tư cách Khách.</span>
            </p>
            <p className="flex items-start gap-3">
              <Settings size={18} className="text-black shrink-0 mt-0.5" strokeWidth={2} />
              <span>Website hiện tại đang được sử dụng cho mục đích học tập, vì vậy một số chức năng hệ thống nâng cao tạm thời bị hạn chế. Thành thật xin lỗi bạn vì sự bất tiện này.</span>
            </p>
            <p className="flex items-start gap-3">
              <ShoppingCart size={18} className="text-black shrink-0 mt-0.5" strokeWidth={2} />
              <span>Bạn vẫn có thể xem sản phẩm và nhấn <strong>Mua ngay</strong> để đặt hàng bình thường nhé!</span>
            </p>
          </div>
          <button
            onClick={() => setShowGuestModal(false)}
            className="bg-black text-white px-8 py-2.5 rounded-md text-sm font-semibold hover:bg-gray-800 transition-colors"
          >
            Tôi đã hiểu
          </button>
        </div>
      </Modal>

      <header className={`fixed top-0 left-0 right-0 z-40 border-b transition-all duration-300 ${navBg}`}>
        {/* Optional subtle gradient for readability when transparent on homepage */}
        {isTransparent && <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-transparent pointer-events-none z-0" />}

        <div className="relative z-10 w-full mx-auto px-4 sm:px-6 lg:px-12 py-1 sm:py-2">
          <div className="flex items-center justify-between lg:grid lg:grid-cols-3">

            {/* Left: Mobile Menu Toggle & Desktop Nav */}
            <div className="flex items-center lg:w-auto lg:justify-start w-auto">

              {/* Mobile menu toggle */}
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                className={`lg:hidden transition-colors duration-300 ${iconColor} ${hoverColor} p-2 -ml-2`}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="3" y1="12" x2="21" y2="12"></line>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <line x1="3" y1="18" x2="21" y2="18"></line>
                </svg>
              </button>

              {/* Desktop Nav */}
              <nav className="hidden lg:flex items-center gap-10">
                {navLinks.map((link) => (
                  <Link
                    key={link.to + link.label}
                    href={link.to}
                    className={`text-sm font-normal uppercase tracking-wide transition-colors duration-300 ${textColor} ${hoverColor}`}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>

            {/* Center: Desktop Logo */}
            <Link href={isGuestMode ? "/shop" : "/"} className="hidden lg:flex items-center justify-center" onClick={() => setIsMobileMenuOpen(false)}>
              <Logo variant="auto" isTransparent={isTransparent} size="md" />
            </Link>

            {/* Center: Mobile Logo */}
            <Link href={isGuestMode ? "/shop" : "/"} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center lg:hidden" onClick={() => setIsMobileMenuOpen(false)}>
              <Logo variant="auto" isTransparent={isTransparent} size="md" />
            </Link>

            {/* Right: Actions */}
            <div className="flex items-center justify-end gap-3 sm:gap-6">

              {/* Search Bar & Dropdown */}
              <div className="relative flex items-center h-10" ref={searchRef}>
                <AnimatePresence mode="wait">
                  {isSearchOpen ? (
                    <motion.div
                      key="search-input"
                      initial={{ width: 0, opacity: 0 }}
                      animate={{ width: isMounted && window.innerWidth < 640 ? 140 : 240, opacity: 1 }}
                      exit={{ width: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: "easeOut" }}
                      className="relative origin-right"
                    >
                      <form onSubmit={handleSearch} className="flex items-center bg-[#1A1A1A] rounded-full px-3 sm:px-4 py-2 border border-[#333] w-full">
                        <Search size={16} className="text-[#888] mr-1.5 shrink-0" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Tìm kiếm..."
                          className="flex-1 bg-transparent border-none p-0 text-[13px] sm:text-sm font-normal text-white placeholder-[#888] focus:ring-0 focus:outline-none min-w-0"
                          autoFocus
                        />
                      </form>

                      {/* Dark Dropdown Results */}
                      <AnimatePresence>
                        {searchQuery.trim().length >= 2 && (
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 10 }}
                            className="absolute top-full right-[-50px] sm:right-0 mt-3 w-[260px] sm:w-[300px] bg-[#1A1A1A] border border-[#333] rounded-2xl shadow-2xl overflow-hidden z-50"
                          >
                            {isSearching ? (
                              <div className="p-4 text-center text-xs text-[#888]">Đang tìm kiếm...</div>
                            ) : searchResults.length > 0 ? (
                              <div className="flex flex-col max-h-[300px] overflow-y-auto custom-scrollbar">
                                {searchResults.map(product => (
                                  <Link
                                    key={product._id}
                                    href={`/products/${product.slug}`}
                                    onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                                    className="flex items-center gap-3 p-3 border-b border-[#333] last:border-b-0 hover:bg-[#2A2A2A] transition-colors"
                                  >
                                    <img src={product.images[0]} alt={product.name} className="w-10 h-12 object-cover rounded-sm" />
                                    <div className="flex flex-col">
                                      <span className="text-xs text-white line-clamp-1">{product.name}</span>
                                      <span className="text-xs text-[#888]">{formatVND(product.price)}</span>
                                    </div>
                                  </Link>
                                ))}
                                <Link
                                  href={`/shop?search=${encodeURIComponent(searchQuery)}`}
                                  onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                                  className="p-3 text-center bg-[#2A2A2A] text-white text-xs hover:bg-[#333] transition-colors"
                                >
                                  Xem tất cả
                                </Link>
                              </div>
                            ) : (
                              <div className="p-4 text-center text-xs text-[#888]">Không tìm thấy sản phẩm</div>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ) : (
                    <motion.button
                      key="search-icon"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      onClick={() => setIsSearchOpen(!isSearchOpen)}
                      className={`transition-colors duration-300 ${iconColor} ${hoverColor} p-2 ${isGuestMode ? '-mr-2' : ''}`}
                    >
                      <Search size={24} strokeWidth={1} />
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>

              {/* User Icon or Dropdown */}
              {!isGuestMode && isMounted && token ? (
                <UserMenu iconColor={iconColor} hoverColor={hoverColor} />
              ) : !isGuestMode ? (
                <Link
                  href="/auth"
                  className={`hidden sm:block transition-colors duration-300 ${iconColor} ${hoverColor}`}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                </Link>
              ) : null}
              {/* Cart button */}
              {!isGuestMode && (
                <button
                  id="cart-toggle-btn"
                onClick={toggleCart}
                suppressHydrationWarning
                className={`relative transition-colors duration-300 ${iconColor} ${hoverColor}`}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <path d="M16 10a4 4 0 0 1-8 0"></path>
                </svg>
                {isMounted && totalQty > 0 && (
                  <span className={`absolute top-[2px] right-[2px] w-1.5 h-1.5 rounded-full ${badgeBg}`} />
                )}
              </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile nav (Full screen overlay) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-50 flex flex-col justify-center items-center overflow-hidden"
          >
            {/* Menu Background */}
            <div className="absolute inset-0 z-0">
              <img
                src="https://pos.nvncdn.com/0406df-94299/ps/SSMA-FADED-LOGO-T-SHIRT-WHITE-7.jpg?v=1782300420"
                alt="Menu Background"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            </div>

            {/* Mobile Logo in Menu */}
            <div className="absolute top-6 left-4 sm:left-6 z-10">
              <Logo variant="light" size="md" />
            </div>

            {/* Close Button */}
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute top-6 right-8 text-white hover:text-gray-300 transition-colors duration-200 z-10"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>

            <nav className="flex flex-col items-center space-y-8 z-10">
              {navLinks.map((link) => (
                <Link
                  key={link.to + link.label}
                  href={link.to}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-white text-3xl font-bold uppercase tracking-wide hover:text-gray-300 active:scale-95 transition-all duration-200"
                >
                  {link.label}
                </Link>
              ))}

              <div className="w-12 h-[2px] bg-white/20 my-6" />

              {token ? (
                <div className="flex flex-col items-center space-y-6">
                  <Link
                    href="/profile"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-white/80 text-lg font-medium uppercase tracking-wide hover:text-white active:scale-95 transition-all duration-200"
                  >
                    ACCOUNT
                  </Link>
                  <Link
                    href="/orders"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-white/80 text-lg font-medium uppercase tracking-wide hover:text-white active:scale-95 transition-all duration-200"
                  >
                    MY ORDERS
                  </Link>
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      logout();
                      router.push('/');
                    }}
                    className="text-white/80 text-lg font-medium uppercase tracking-wide hover:text-white active:scale-95 transition-all duration-200"
                  >
                    LOGOUT
                  </button>
                </div>
              ) : isGuestMode ? null : (
                <Link
                  href="/auth"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-white/80 text-lg font-medium uppercase tracking-wide hover:text-white active:scale-95 transition-all duration-200"
                >
                  LOGIN
                </Link>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Header;
