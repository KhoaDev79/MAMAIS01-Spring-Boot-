"use client";
import Link from 'next/link';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';;
import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Hand, Settings, ShoppingCart } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import useCart from '@/hooks/useCart';
import UserMenu from '@/components/layout/UserMenu';
import Logo from '../ui/Logo.jsx';
import Modal from '@/components/ui/Modal';
import { getProductsAPI, getPopularSearchesAPI } from '@/api/productApi';
import { track } from '@/lib/tracking/tracker';
import { formatVND } from '@/utils/formatCurrency';
import { useHasMounted } from '@/hooks/useHasMounted';

const subscribeNothing = () => () => {};
const readGuestCookie = () => document.cookie.includes('guestMode=true');

const Header = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isShopHovered, setIsShopHovered] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  // Kết quả tìm nhanh, kèm từ khóa mà kết quả đó thuộc về
  const [searchState, setSearchState] = useState({ query: '', products: [], aiIds: [] });
  // "Most searched": từ khóa khách tìm nhiều nhất (tải 1 lần khi mở ô tìm kiếm)
  const [popularSearches, setPopularSearches] = useState(null);
  const trimmedQuery = searchQuery.trim();
  const searchResults = trimmedQuery.length >= 2 ? searchState.products : [];
  const isSearching = trimmedQuery.length >= 2 && searchState.query !== trimmedQuery;
  const [isScrolled, setIsScrolled] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);
  const isMounted = useHasMounted();
  // Chế độ khách (đọc cookie trên trình duyệt; trên server = false như trước)
  const isGuestMode = useSyncExternalStore(subscribeNothing, readGuestCookie, () => false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const { totalQty, toggleCart } = useCart();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const location = usePathname();
  const router = useRouter();
  const searchRef = useRef(null);
  const [windowHeight, setWindowHeight] = useState(800);
  const [introDone, setIntroDone] = useState(false);

  // Lần đầu chạy trên trình duyệt: đo chiều cao màn hình 1 lần, và chào khách 1 lần mỗi phiên
  const [initializedOnClient, setInitializedOnClient] = useState(false);
  if (isMounted && !initializedOnClient) {
    setInitializedOnClient(true);
    setWindowHeight(window.innerHeight);
    if (isGuestMode && !sessionStorage.getItem('guestWelcomeShown')) {
      setShowGuestModal(true);
    }
  }
  useEffect(() => {
    if (showGuestModal) sessionStorage.setItem('guestWelcomeShown', 'true');
  }, [showGuestModal]);

  useEffect(() => {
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

  useEffect(() => {
    if (!isSearchOpen || popularSearches) return;
    let ignore = false;
    getPopularSearchesAPI()
      .then(({ data }) => { if (!ignore) setPopularSearches(data.searches || []); })
      .catch(() => { if (!ignore) setPopularSearches([]); });
    return () => { ignore = true; };
  }, [isSearchOpen, popularSearches]);

  // Rê chuột: mở ô tìm kiếm ngay; chuột rời vùng tìm kiếm mà CHƯA gõ gì thì đóng (đang gõ thì giữ nguyên)
  const closeTimer = useRef(null);
  const cancelCloseSearch = () => clearTimeout(closeTimer.current);
  // Chỉ chuột mới mở bằng rê (pointerType 'mouse'); màn hình cảm ứng vẫn bấm để mở như cũ
  const openSearchOnHover = () => {
    cancelCloseSearch();
    setIsSearchOpen(true);
  };
  const closeSearchOnLeave = () => {
    if (!isSearchOpen || searchQuery.trim()) return;
    closeTimer.current = setTimeout(() => setIsSearchOpen(false), 250);
  };
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const goSearch = (term) => {
    setIsSearchOpen(false);
    setSearchQuery('');
    router.push(`/shop?search=${encodeURIComponent(term)}`);
  };

  // Live search debounced; bỏ qua kết quả của từ khóa cũ nếu người dùng đã gõ tiếp
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    let ignore = false;
    const timer = setTimeout(async () => {
      try {
        const { data } = await getProductsAPI({ search: q, limit: 5 });
        if (!ignore) setSearchState({ query: q, products: data.products || [], aiIds: data.aiMatchIds || [] });
      } catch (err) {
        console.warn(err?.message || err);
        if (!ignore) setSearchState((prev) => ({ query: q, products: prev.products }));
      }
    }, 400);
    return () => { ignore = true; clearTimeout(timer); };
  }, [searchQuery]);

  // Check if we are on the homepage
  const isHomePage = location === '/';

  // Transform values for Logo are now handled via Framer Motion's animate prop

  // Handle scroll to change nav appearance and auto-hide
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setIsScrolled(currentScrollY > 10);

      if (currentScrollY > 20 && !introDone) {
        setIntroDone(true);
      }

      if (currentScrollY > lastScrollY.current && currentScrollY > 60) {
        setIsVisible(false);
      } else {
        setIsVisible(true);
      }
      lastScrollY.current = currentScrollY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [introDone]);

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
  // Trang chủ và trang Shop có ảnh banner lớn phía trên: thanh menu trong suốt khi đang ở đầu trang
  const hasHeroBanner = isHomePage || location === '/shop';
  const isTransparent = hasHeroBanner && !isScrolled && !isShopHovered && !isSearchOpen;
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

      <header ref={searchRef}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') closeSearchOnLeave(); }}
        onPointerEnter={cancelCloseSearch}
        className={`fixed top-0 left-0 right-0 z-40 border-b transition-all duration-300 ${navBg} ${isVisible ? 'translate-y-0' : '-translate-y-full'}`}>
        {/* Optional subtle gradient for readability when transparent on homepage */}
        {isTransparent && <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-transparent pointer-events-none z-0" />}

        <div className="relative z-10 w-full mx-auto px-4 sm:px-6 lg:px-12 h-8 flex flex-col justify-center">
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
              <nav className="hidden lg:flex items-center gap-10 h-8">
                {navLinks.map((link) => (
                  <Link
                    key={link.to + link.label}
                    href={link.to}
                    className={`text-[11px] font-normal uppercase tracking-normal transition-colors duration-300 ${textColor} ${hoverColor} h-full flex items-center`}
                    onMouseEnter={() => link.label === 'SHOP' && setIsShopHovered(true)}
                    onMouseLeave={() => link.label === 'SHOP' && setIsShopHovered(false)}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>

            {/* Center: Desktop Logo */}
            <div className="hidden lg:flex items-center justify-center">
              <motion.div
                initial={false}
                animate={{
                  y: isHomePage && !introDone ? windowHeight * 0.35 : 0,
                  scale: isHomePage && !introDone ? 3.5 : 1
                }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
              >
                <Link href={isGuestMode ? "/shop" : "/"} onClick={() => setIsMobileMenuOpen(false)}>
                  <Logo variant="auto" isTransparent={isTransparent} size="md" />
                </Link>
              </motion.div>
            </div>

            {/* Center: Mobile Logo */}
            <motion.div
              initial={false}
              animate={{
                y: isHomePage && !introDone ? windowHeight * 0.35 : 0,
                scale: isHomePage && !introDone ? 3.5 : 1
              }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center lg:hidden pointer-events-auto"
            >
              <Link href={isGuestMode ? "/shop" : "/"} onClick={() => setIsMobileMenuOpen(false)}>
                <Logo variant="auto" isTransparent={isTransparent} size="md" />
              </Link>
            </motion.div>

            {/* Right: Actions */}
            <div className="flex items-center justify-end gap-3 sm:gap-6">

              {/* Search Trigger */}
              <button
                onClick={() => setIsSearchOpen(!isSearchOpen)}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') openSearchOnHover(); }}
                className={`transition-colors duration-300 ${iconColor} ${hoverColor} p-1 ${isGuestMode ? '-mr-1' : ''} flex items-center text-[11px] font-normal uppercase tracking-normal`}
              >
                <span className="hidden lg:inline">SEARCH</span>
                <Search size={24} strokeWidth={1} className="lg:hidden" />
              </button>

              {/* User Icon or Dropdown */}
              {!isGuestMode && isMounted && token ? (
                <UserMenu iconColor={iconColor} hoverColor={hoverColor} />
              ) : !isGuestMode ? (
                <Link
                  href="/auth"
                  className={`hidden sm:flex items-center transition-colors duration-300 ${iconColor} ${hoverColor} p-1 text-[11px] font-normal uppercase tracking-normal`}
                >
                  <span className="hidden lg:inline">ACCOUNT</span>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="lg:hidden">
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
                  className={`relative transition-colors duration-300 ${iconColor} ${hoverColor} p-1 flex items-center text-[11px] font-normal uppercase tracking-normal`}
                >
                  <span className="hidden lg:inline">
                    BAG {isMounted && totalQty > 0 ? `(${totalQty})` : ''}
                  </span>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="lg:hidden">
                    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                    <line x1="3" y1="6" x2="21" y2="6"></line>
                    <path d="M16 10a4 4 0 0 1-8 0"></path>
                  </svg>
                  {/* Mobile badge */}
                  {isMounted && totalQty > 0 && (
                    <span className={`absolute lg:hidden top-[2px] right-[2px] w-3 h-3 rounded-full ${badgeBg} flex items-center justify-center text-[7px] text-white font-bold`}>
                      {totalQty}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* SHOP Mega Menu */}
        <div
          className={`absolute top-full left-0 right-0 bg-white border-t transition-all duration-300 overflow-hidden shadow-2xl origin-top ${isShopHovered ? 'max-h-[600px] opacity-100 border-[#E5E5E5] pointer-events-auto' : 'max-h-0 opacity-0 border-transparent pointer-events-none'}`}
          onMouseEnter={() => setIsShopHovered(true)}
          onMouseLeave={() => setIsShopHovered(false)}
        >
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12 py-10 flex justify-between">
            {/* Left: Link List */}
            <div className="w-1/4 flex flex-col gap-5">
              <Link onClick={() => setIsShopHovered(false)} href="/shop" className="text-[11px] font-normal text-[#111] hover:text-[#6B6B6B] uppercase tracking-normal transition-colors w-fit">ALL CLOTHING</Link>
              <Link onClick={() => setIsShopHovered(false)} href="/shop" className="text-[11px] font-normal text-[#111] hover:text-[#6B6B6B] uppercase tracking-normal transition-colors w-fit">NEW ARRIVALS</Link>
              <Link onClick={() => setIsShopHovered(false)} href="/shop?category=TEE" className="text-[11px] font-normal text-[#111] hover:text-[#6B6B6B] uppercase tracking-normal transition-colors w-fit">TEE</Link>
              <Link onClick={() => setIsShopHovered(false)} href="/shop?category=SHIRT" className="text-[11px] font-normal text-[#111] hover:text-[#6B6B6B] uppercase tracking-normal transition-colors w-fit">SHIRT</Link>
              <Link onClick={() => setIsShopHovered(false)} href="/shop?category=HOODIE" className="text-[11px] font-normal text-[#111] hover:text-[#6B6B6B] uppercase tracking-normal transition-colors w-fit">HOODIE</Link>
              <Link onClick={() => setIsShopHovered(false)} href="/shop?category=JACKET" className="text-[11px] font-normal text-[#111] hover:text-[#6B6B6B] uppercase tracking-normal transition-colors w-fit">JACKET</Link>
              <Link onClick={() => setIsShopHovered(false)} href="/shop?category=PANT" className="text-[11px] font-normal text-[#111] hover:text-[#6B6B6B] uppercase tracking-normal transition-colors w-fit">PANT</Link>
              <Link onClick={() => setIsShopHovered(false)} href="/shop?category=SHORT" className="text-[11px] font-normal text-[#111] hover:text-[#6B6B6B] uppercase tracking-normal transition-colors w-fit">SHORT</Link>
              <Link onClick={() => setIsShopHovered(false)} href="/shop?category=ACCESSORIES" className="text-[11px] font-normal text-[#111] hover:text-[#6B6B6B] uppercase tracking-normal transition-colors w-fit">ACCESSORIES</Link>
            </div>

            {/* Right: Featured Images */}
            <div className="w-3/4 flex justify-end gap-4">
              <div className="w-1/3 aspect-[3/4] overflow-hidden group/img relative">
                <Link onClick={() => setIsShopHovered(false)} href="/shop?gender=nam" className="block w-full h-full">
                  <img src="https://res.cloudinary.com/bziesgty/image/upload/v1785924652/758396234_1484308900378319_2600780570346748470_n_osq5rp.jpg" alt="Menswear" className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-black/10 group-hover/img:bg-transparent transition-colors duration-500"></div>
                  <p className="absolute bottom-6 left-0 w-full text-[11px] text-white uppercase tracking-normal text-center">MENSWEAR</p>
                </Link>
              </div>
              <div className="w-1/3 aspect-[3/4] overflow-hidden group/img relative">
                <Link onClick={() => setIsShopHovered(false)} href="/shop?gender=nu" className="block w-full h-full">
                  <img src="https://res.cloudinary.com/bziesgty/image/upload/v1785945196/SSMA-BODY-LANGUAGE-TANKTOP-WHITE-5_isswyp.jpg" alt="Womenswear" className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-black/10 group-hover/img:bg-transparent transition-colors duration-500"></div>
                  <p className="absolute bottom-6 left-0 w-full text-[11px] text-white uppercase tracking-normal text-center">WOMENSWEAR</p>
                </Link>
              </div>
              <div className="w-1/3 aspect-[3/4] overflow-hidden group/img relative">
                <Link onClick={() => setIsShopHovered(false)} href="/shop?category=ACCESSORIES" className="block w-full h-full">
                  <img src="https://res.cloudinary.com/bziesgty/image/upload/v1784216322/20250821_4dSyWBcz_gjeiku.jpg" alt="Accessories" className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-black/10 group-hover/img:bg-transparent transition-colors duration-500"></div>
                  <p className="absolute bottom-6 left-0 w-full text-[11px] text-white uppercase tracking-normal text-center">ACCESSORIES</p>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width Search Dropdown */}
        <AnimatePresence>
          {isSearchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="absolute top-full left-0 right-0 bg-white border-y border-black overflow-visible shadow-lg z-40"
            >
              <div className="w-full px-4 sm:px-5 py-2.5 relative">
                <form onSubmit={handleSearch} className="flex items-center w-full">
                  <Search className="w-4 h-4 text-black mr-3 shrink-0" strokeWidth={1.5} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="What are you looking for?"
                    aria-label="Tìm sản phẩm (gõ tên hoặc mô tả, ví dụ: áo khoác đen đi chơi tối)"
                    className="w-full bg-transparent border-none outline-none text-black text-[13px] placeholder:uppercase placeholder:text-[11px] placeholder:text-[#8A8A8A] placeholder:tracking-[0.02em]"
                    autoFocus
                  />
                </form>

                {/* Most searched: hiện khi ô tìm kiếm còn trống (như các web thời trang lớn) */}
                {searchQuery.trim().length < 2 && popularSearches?.length > 0 && (
                  <div className="mt-2.5 -mx-4 sm:-mx-5 border-t border-black pt-6 pb-5 md:pt-7 md:pb-6 text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.04em] text-black">Most searched</p>
                    <ul className="mt-3.5 space-y-2">
                      {popularSearches.map((term) => (
                        <li key={term}>
                          <button type="button" onClick={() => goSearch(term)}
                            className="text-[13px] text-black capitalize hover:underline underline-offset-4">
                            {term}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Dropdown Results */}
                <AnimatePresence>
                  {searchQuery.trim().length >= 2 && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="absolute top-full left-4 sm:left-6 lg:left-12 mt-2 w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)] lg:w-[calc(100%-6rem)] max-w-3xl bg-white border border-[#E5E5E5] shadow-2xl overflow-hidden z-50 rounded-b-md"
                    >
                      {isSearching ? (
                        <div className="p-4 text-center text-xs text-gray-500">Đang tìm kiếm...</div>
                      ) : searchResults.length > 0 ? (
                        <div className="flex flex-col max-h-[350px] overflow-y-auto custom-scrollbar">
                          {searchResults.map(product => (
                            <Link
                              key={product._id}
                              href={`/products/${product.slug}`}
                              onClick={() => {
                                track('search', { query: trimmedQuery, results: searchResults.length, via: 'live' });
                                setIsSearchOpen(false); setSearchQuery('');
                              }}
                              className="flex items-center gap-4 p-4 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors"
                            >
                              <img src={product.images[0]} alt={product.name} className="w-12 h-14 object-cover rounded-sm" />
                              <div className="flex flex-col">
                                <span className="text-sm font-medium text-black line-clamp-1">{product.name}</span>
                                {searchState.aiIds.includes(product._id) && (
                                  <span className="mt-0.5 text-[10px] font-semibold uppercase text-[#6B6B6B]" title="Tìm theo ý nghĩa mô tả bằng AI">✦ Gợi ý AI</span>
                                )}
                                <span className="text-xs text-gray-600 mt-1">{formatVND(product.price)}</span>
                              </div>
                            </Link>
                          ))}
                          <Link
                            href={`/shop?search=${encodeURIComponent(searchQuery)}`}
                            onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                            className="p-4 text-center bg-gray-50 text-black text-xs hover:bg-gray-100 transition-colors font-semibold uppercase tracking-widest"
                          >
                            Xem tất cả
                          </Link>
                        </div>
                      ) : (
                        <div className="p-4 text-center text-xs text-gray-500">Không tìm thấy sản phẩm phù hợp. Thử mô tả khác, ví dụ “đồ đi biển”.</div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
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
                  className="text-white text-3xl font-bold uppercase tracking-normal hover:text-gray-300 active:scale-95 transition-all duration-200"
                >
                  {link.label}
                </Link>
              ))}

              <div className="w-12 h-[2px] bg-white/20 my-6" />

              {token ? (
                <div className="flex flex-col items-center space-y-6">
                  <Link
                    href={user?.role === 'admin' ? '/admin' : '/account'}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-white/80 text-lg font-medium uppercase tracking-normal hover:text-white active:scale-95 transition-all duration-200"
                  >
                    {user?.role === 'admin' ? 'DASHBOARD' : 'ACCOUNT'}
                  </Link>
                  {user?.role !== 'admin' && (
                    <Link
                      href="/account/orders"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="text-white/80 text-lg font-medium uppercase tracking-normal hover:text-white active:scale-95 transition-all duration-200"
                    >
                      MY ORDERS
                    </Link>
                  )}
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      logout();
                      router.push('/');
                    }}
                    className="text-white/80 text-lg font-medium uppercase tracking-normal hover:text-white active:scale-95 transition-all duration-200"
                  >
                    LOGOUT
                  </button>
                </div>
              ) : isGuestMode ? null : (
                <Link
                  href="/auth"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-white/80 text-lg font-medium uppercase tracking-normal hover:text-white active:scale-95 transition-all duration-200"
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
