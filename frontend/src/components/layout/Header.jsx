"use client";
import Link from 'next/link';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';;
import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Hand, Settings, ShoppingCart, X } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import useCart from '@/hooks/useCart';
import UserMenu from '@/components/layout/UserMenu';
import Logo from '../ui/Logo.jsx';
import Modal from '@/components/ui/Modal';
import { getProductsAPI } from '@/api/productApi';
import { track } from '@/lib/tracking/tracker';
import { formatVND } from '@/utils/formatCurrency';
import { useHasMounted } from '@/hooks/useHasMounted';
import { useSiteImages } from '@/lib/siteImages';
import CollectionsMenu from '@/components/layout/CollectionsMenu';
import ShopMenu from '@/components/layout/ShopMenu';
import PromoMenu from '@/components/layout/PromoMenu';
import FullMenu from '@/components/layout/FullMenu';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';
import PromoMarquee from '@/components/layout/PromoMarquee';
import { usePromotions, promotionHref } from '@/lib/promotions';

const subscribeNothing = () => () => {};
const readGuestCookie = () => document.cookie.includes('guestMode=true');

const Header = () => {
  const { t } = useT();
  const img = useSiteImages(); // ảnh do admin thay ở Product Grid
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isFullMenuOpen, setIsFullMenuOpen] = useState(false); // menu trắng toàn màn hình (trang Trợ giúp)
  const closeFullMenu = useCallback(() => setIsFullMenuOpen(false), []);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  // Điện thoại / máy tính bảng (< lg): ô tìm kiếm mở bằng bấm thì CỐ ĐỊNH — không đóng khi chạm ra ngoài hay cuộn trang;
  // chỉ đóng bằng nút X hoặc bấm lại icon kính lúp. Máy tính (chuột) giữ cách cũ.
  const [searchPinned, setSearchPinned] = useState(false);
  const [isShopHovered, setIsShopHovered] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  // Kết quả tìm nhanh, kèm từ khóa mà kết quả đó thuộc về
  const [searchState, setSearchState] = useState({ query: '', products: [], aiIds: [] });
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
  const [windowWidth, setWindowWidth] = useState(1440);
  const [introDone, setIntroDone] = useState(false);

  // Lần đầu chạy trên trình duyệt: đo chiều cao màn hình 1 lần, và chào khách 1 lần mỗi phiên
  const [initializedOnClient, setInitializedOnClient] = useState(false);
  if (isMounted && !initializedOnClient) {
    setInitializedOnClient(true);
    setWindowHeight(window.innerHeight);
    setWindowWidth(window.innerWidth);
    if (isGuestMode && !sessionStorage.getItem('guestWelcomeShown')) {
      setShowGuestModal(true);
    }
  }
  useEffect(() => {
    if (showGuestModal) sessionStorage.setItem('guestWelcomeShown', 'true');
  }, [showGuestModal]);

  useEffect(() => {
    // chỉ CHUỘT bấm ra ngoài mới đóng (chạm trên màn hình cảm ứng không đóng — ô tìm kiếm cố định trên điện thoại)
    const handleClickOutside = (event) => {
      if (event.pointerType !== 'mouse') return;
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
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

  // Chương trình khuyến mãi đang chạy (admin đặt). Trang chủ có chương trình → thanh chữ chạy nằm TRÊN CÙNG, thanh menu
  // dịch xuống ngay dưới nó (cao 28px điện thoại / 32px từ sm) → mọi vị trí tính theo thanh menu cộng thêm độ cao này.
  const { promotions } = usePromotions();
  // Trang chương trình khuyến mãi (/promotions/<slug>): thanh chữ chạy + thanh menu trong suốt trên ảnh banner như trang chủ
  const promoSlug = location.startsWith('/promotions/') ? decodeURIComponent(location.split('/')[2] || '') : null;
  // Thanh chữ chạy: trang chủ, Shop, The New và trang chương trình
  const showMarquee = (isHomePage || location === '/shop' || location === '/the-new' || Boolean(promoSlug)) && promotions.length > 0;
  const marqueeH = showMarquee ? (windowWidth >= 640 ? 32 : 28) : 0;

  // Quay lại trang chủ (đang ở đầu trang) → logo lớn lại hiện giữa màn hình như lúc mới vào
  const [introPage, setIntroPage] = useState(location);
  if (introPage !== location) {
    setIntroPage(location);
    if (location === '/') setIntroDone(false);
  }

  // Đổi cỡ cửa sổ → đo lại (logo lớn đầu trang chủ luôn nằm đúng giữa màn hình)
  useEffect(() => {
    const onResize = () => { setWindowHeight(window.innerHeight); setWindowWidth(window.innerWidth); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);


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

  // Trang chủ và /the-new: thanh menu trong suốt mỗi khi nó đang nằm trên ảnh / video (không chỉ ở đầu trang).
  // Dò 3 điểm (trái / giữa / phải) ngay dưới thanh menu: cả 3 đều có ảnh / video → trong suốt; chạm nền trắng → nền trắng.
  // Vùng gắn data-nav-solid (vd dải ảnh sản phẩm nền sáng) không tính là ảnh.
  const mediaAware = isHomePage || location === '/the-new' || Boolean(promoSlug);
  const [mediaUnder, setMediaUnder] = useState(false);
  useEffect(() => {
    if (!mediaAware) return undefined;
    let raf = 0;
    const isMedia = (el) => (el.tagName === 'IMG' || el.tagName === 'VIDEO') && !el.closest('header, [data-nav-solid]');
    const check = () => {
      raf = 0;
      const w = window.innerWidth;
      const y = marqueeH + 16; // giữa thanh menu (cao 32px, nằm dưới thanh chữ chạy nếu có)
      setMediaUnder([24, w / 2, w - 24].every((x) => document.elementsFromPoint(x, y).some(isMedia)));
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(check); };
    schedule();
    const late = setTimeout(schedule, 800); // ảnh / video tải xong sau lần dò đầu
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(late);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [mediaAware, location, marqueeH]);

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

  // Chương trình khuyến mãi đang chạy (admin đặt) → mục riêng trên menu, đứng trước SHOP. Không có → menu như cũ.
  // Máy tính: 1–2 chương trình hiện thẳng tên; từ 3 trở lên gộp thành 1 mục SALE có danh sách (menu không bị tràn).
  const promoLinks = promotions.map((p) => ({ id: `PROMO-${p.id}`, to: promotionHref(p), label: p.name.toUpperCase() }));
  const promoGrouped = promoLinks.length > 2;
  // Menu lớn của chương trình đang mở: id mục menu (`PROMO-<id>`), 'SALE' (gộp tất cả) hoặc null
  const [promoMenu, setPromoMenu] = useState(null);
  const isPromoOpen = promoMenu !== null;
  const promoMenuItems = promoMenu === 'SALE' ? promotions : promotions.filter((p) => `PROMO-${p.id}` === promoMenu);

  const navLinks = [
    { id: 'SHOP', to: '/shop', label: t('nav.shop') },
    { id: 'COLLECTIONS', to: '/collections', label: t('nav.collections') },
    { id: 'HELP', to: '/help', label: t('nav.help') },
  ];

  // Menu lớn SHOP / COLLECTIONS: mở khi rê chuột vào chữ, đóng khi chuột rời thanh menu,
  // rê sang mục khác / SEARCH, bấm Esc hoặc chọn 1 link
  const [isCollectionsOpen, setIsCollectionsOpen] = useState(false);
  const megaOpen = isShopHovered || isCollectionsOpen || isPromoOpen;

  /**
   * Logo lớn đầu trang chủ: vừa vào trang → logo nằm GIỮA màn hình, phóng to; cuộn xuống → bay nhanh lên giữa thanh menu.
   * Thanh menu cao 32px → tâm logo ở 16px; dời xuống (cao màn hình / 2 − 16) là đúng tâm màn hình.
   * Cỡ: máy tính ×5 (~620px), điện thoại theo bề ngang (~80% màn hình); không quá rộng ở cửa sổ hẹp.
   * Chưa đo được màn hình (lúc tải trang) → ẩn logo lớn để không thấy logo trượt từ chỗ sai về giữa.
   */
  const heroLogo = isHomePage && !introDone && !megaOpen; // mở menu lớn → logo về thanh menu
  const heroY = windowHeight / 2 - 16 - marqueeH;
  const LOGO_W_DESKTOP = 125; // bề ngang logo cỡ md trên máy tính (24px × 5.2)
  const LOGO_W_MOBILE = 104;  // cỡ md trên điện thoại (20px × 5.2)
  const desktopScale = Math.min(5, (windowWidth * 0.55) / LOGO_W_DESKTOP);
  const mobileScale = Math.min(4, (windowWidth * 0.8) / LOGO_W_MOBILE);
  const logoTransition = { duration: 0.35, ease: [0.33, 1, 0.68, 1] }; // nhanh, êm cuối đường
  const closeMega = () => { setIsShopHovered(false); setIsCollectionsOpen(false); setPromoMenu(null); };
  useEffect(() => {
    if (!megaOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setIsShopHovered(false); setIsCollectionsOpen(false); setPromoMenu(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [megaOpen]);
  // Mỗi lúc chỉ mở 1 phần: rê vào SHOP / COLLECTIONS thì đóng ô tìm kiếm (và ngược lại, xem nút SEARCH)
  const onNavEnter = (label) => {
    setPromoMenu(label === 'SALE' || String(label).startsWith('PROMO-') ? label : null);
    setIsShopHovered(label === 'SHOP');
    setIsCollectionsOpen(label === 'COLLECTIONS');
    cancelCloseSearch();
    setIsSearchOpen(false);
  };

  // Determine styles based on scroll position and route
  // Trang chủ và trang Shop có ảnh banner lớn phía trên: thanh menu trong suốt khi đang ở đầu trang
  const hasHeroBanner = isHomePage || location === '/shop';
  // Thanh menu đang nằm trên ảnh / video đầu trang (chưa cuộn xuống phần nền trắng)
  const overMedia = (hasHeroBanner && !isScrolled) || (mediaAware && mediaUnder);
  // Menu SHOP / COLLECTIONS: trên ảnh / video → nền mờ trong suốt, chữ trắng; trên nền trắng → nền trắng như SEARCH
  const isTransparent = megaOpen ? overMedia : (overMedia && !isSearchOpen);
  // Trang Trợ giúp: ảnh đầu trang phủ trắng mờ → thanh menu trong suốt nhưng giữ chữ đen (khi chưa cuộn, không mở menu / tìm kiếm)
  const isHelpPage = location === '/help';
  const clearOnLight = isHelpPage && !isScrolled && !megaOpen && !isSearchOpen;
  const navBg = isTransparent || clearOnLight ? 'bg-transparent border-transparent' : 'bg-white border-gray-200';
  const textColor = isTransparent ? 'text-white' : 'text-black';
  const iconColor = isTransparent ? 'text-white' : 'text-black';
  const hoverColor = isTransparent ? 'hover:text-gray-300' : 'hover:text-black';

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
              <span><strong>{t('guest.hello')}</strong> {t('guest.intro')}</span>
            </p>
            <p className="flex items-start gap-3">
              <Settings size={18} className="text-black shrink-0 mt-0.5" strokeWidth={2} />
              <span>{t('guest.notice')}</span>
            </p>
            <p className="flex items-start gap-3">
              <ShoppingCart size={18} className="text-black shrink-0 mt-0.5" strokeWidth={2} />
              <span>{t('guest.buyBefore')} <strong>{t('guest.buyStrong')}</strong> {t('guest.buyAfter')}</span>
            </p>
          </div>
          <button
            onClick={() => setShowGuestModal(false)}
            className="bg-black text-white px-8 py-2.5 rounded-md text-sm font-semibold hover:bg-gray-800 transition-colors"
          >
            {t('guest.ok')}
          </button>
        </div>
      </Modal>

      <header ref={searchRef}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') { closeSearchOnLeave(); closeMega(); } }}
        onPointerEnter={cancelCloseSearch}
        className={`fixed top-0 left-0 right-0 z-40 border-b transition-all duration-300 ${navBg} ${isVisible || megaOpen || (isSearchOpen && searchPinned) ? 'translate-y-0' : '-translate-y-full'}`}>
        {/* Optional subtle gradient for readability when transparent on homepage */}
        {/* Thanh chữ chạy chương trình khuyến mãi — trang chủ, TRÊN CÙNG (trên thanh menu), ẩn / hiện cùng thanh menu */}
        {showMarquee && <PromoMarquee slug={promoSlug} />}

        {/* Phần thanh menu: menu lớn / ô tìm kiếm định vị theo khung này → luôn nằm dưới thanh chữ chạy */}
        <div className="relative">
        {isTransparent && !megaOpen && <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-transparent pointer-events-none z-0" />}

        <ShopMenu open={isShopHovered} glass={overMedia} onClose={() => setIsShopHovered(false)} />
        <CollectionsMenu open={isCollectionsOpen} glass={overMedia} onClose={() => setIsCollectionsOpen(false)} />
        <PromoMenu open={isPromoOpen} glass={overMedia} promotions={promoMenuItems} onClose={() => setPromoMenu(null)} />

        {isHelpPage ? (
          /* Trang Trợ giúp: thanh tối giản — nút menu 2 gạch bên trái, TÌM KIẾM có gạch chân bên phải
             (GIỎ / ĐĂNG NHẬP / TRỢ GIÚP nằm trong ảnh đầu trang, xem HelpPage) */
          <div className="relative z-10 px-4 sm:px-6 lg:px-12 pt-4 pb-3 flex items-start justify-between">
            <button type="button" aria-label={t('nav.openMenu')} onClick={() => { closeMega(); setIsSearchOpen(false); setIsFullMenuOpen(true); }}
              className="group flex w-12 sm:w-24 flex-col gap-[7px] sm:gap-[9px] py-2 text-[#111]">
              <span className="h-px w-full bg-current transition-transform duration-300 group-hover:scale-x-75 origin-left" />
              <span className="h-px w-full bg-current" />
            </button>
            <button type="button" onClick={() => { closeMega(); setSearchPinned(window.innerWidth < 1024); setIsSearchOpen((v) => !v); }}
              className="w-32 sm:w-52 border-b border-[#111] pb-2 text-right text-[10px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] hover:opacity-60 transition-opacity">
              {t('side.search')}
            </button>
          </div>
        ) : (
        <div className="relative z-10 w-full mx-auto px-4 sm:px-6 lg:px-12 h-8 flex flex-col justify-center">
          <div className="flex items-center justify-between lg:grid lg:grid-cols-3">

            {/* Left: Mobile Menu Toggle & Desktop Nav */}
            <div className="flex items-center lg:w-auto lg:justify-start w-auto">

              {/* Mobile menu toggle */}
              <button
                type="button"
                aria-label={t('nav.openMenu')}
                onClick={() => setIsMobileMenuOpen(true)}
                className={`lg:hidden transition-colors duration-300 ${iconColor} ${hoverColor} p-2 -ml-2`}
              >
                {/* icon nét mảnh tối giản: 1 gạch dài + 1 gạch ngắn */}
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true">
                  <line x1="3" y1="9" x2="21" y2="9" />
                  <line x1="3" y1="15" x2="13" y2="15" />
                </svg>
              </button>

              {/* Desktop Nav */}
              <nav className="hidden lg:flex items-center gap-10 h-8">
                {/* Chương trình khuyến mãi: rê chuột → menu lớn (tên + các mức giảm), cùng kiểu SHOP / COLLECTIONS */}
                {promoGrouped ? (
                  <button type="button" aria-expanded={promoMenu === 'SALE'} aria-haspopup="true"
                    onMouseEnter={() => onNavEnter('SALE')}
                    onClick={() => setPromoMenu((m) => (m === 'SALE' ? null : 'SALE'))}
                    className={`text-[11px] font-normal uppercase tracking-normal transition-colors duration-300 ${textColor} ${hoverColor} h-full flex items-center`}>
                    <span className={promoMenu === 'SALE' ? 'underline underline-offset-4' : ''}>{t('promo.sale')}</span>
                  </button>
                ) : promoLinks.map((link) => (
                  <Link
                    key={link.id}
                    href={link.to}
                    aria-haspopup="true"
                    aria-expanded={promoMenu === link.id}
                    className={`text-[11px] font-normal uppercase tracking-normal transition-colors duration-300 ${textColor} ${hoverColor} h-full flex items-center`}
                    onMouseEnter={() => onNavEnter(link.id)}
                    onClick={closeMega}
                  >
                    <span className={`block max-w-[160px] truncate ${promoMenu === link.id || location === link.to ? 'underline underline-offset-4' : ''}`}>{link.label}</span>
                  </Link>
                ))}
                {navLinks.map((link) => (
                  <Link
                    key={link.to + link.label}
                    href={link.to}
                    className={`text-[11px] font-normal uppercase tracking-normal transition-colors duration-300 ${textColor} ${hoverColor} h-full flex items-center`}
                    onMouseEnter={() => onNavEnter(link.id)}
                    onClick={closeMega}
                  >
                    <span className={(link.id === 'COLLECTIONS' && isCollectionsOpen) || (link.id === 'SHOP' && isShopHovered) ? 'underline underline-offset-4' : ''}>{link.label}</span>
                  </Link>
                ))}
              </nav>
            </div>

            {/* Center: Desktop Logo */}
            <div className="hidden lg:flex items-center justify-center">
              <motion.div
                initial={false}
                animate={{
                  y: heroLogo ? heroY : 0,
                  scale: heroLogo ? desktopScale : 1,
                  opacity: heroLogo && !initializedOnClient ? 0 : 1,
                }}
                transition={logoTransition}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
              >
                <Link href={isGuestMode ? "/shop" : "/"} onClick={() => setIsMobileMenuOpen(false)} className="flex">
                  <Logo variant="auto" isTransparent={isTransparent} size="md" />
                </Link>
              </motion.div>
            </div>

            {/* Center: Mobile Logo */}
            <motion.div
              initial={false}
              animate={{
                y: isHomePage && !introDone ? heroY : 0,
                scale: isHomePage && !introDone ? mobileScale : 1,
                opacity: isHomePage && !introDone && !initializedOnClient ? 0 : 1,
              }}
              transition={logoTransition}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center lg:hidden pointer-events-auto"
            >
              <Link href={isGuestMode ? "/shop" : "/"} onClick={() => setIsMobileMenuOpen(false)} className="flex">
                <Logo variant="auto" isTransparent={isTransparent} size="md" />
              </Link>
            </motion.div>

            {/* Right: Actions */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-6">

              {/* Search Trigger */}
              <button
                onClick={() => { closeMega(); setSearchPinned(window.innerWidth < 1024); setIsSearchOpen(!isSearchOpen); }}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') { closeMega(); openSearchOnHover(); } }}
                className={`order-2 lg:order-none transition-colors duration-300 ${iconColor} ${hoverColor} p-1 ${isGuestMode ? '-mr-1' : ''} flex items-center text-[11px] font-normal uppercase tracking-normal`}
              >
                <span className="hidden lg:inline">{t('nav.search')}</span>
                {/* kính lúp nét mảnh, cán ngắn */}
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" className="lg:hidden w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true">
                  <circle cx="11" cy="11" r="6" />
                  <line x1="15.5" y1="15.5" x2="19" y2="19" />
                </svg>
                <span className="sr-only lg:hidden">{t('nav.search')}</span>
              </button>

              {/* User Icon or Dropdown */}
              {!isGuestMode && isMounted && token ? (
                <UserMenu iconColor={iconColor} hoverColor={hoverColor} className="hidden lg:flex" />
              ) : !isGuestMode ? (
                <Link
                  href="/auth"
                  className={`hidden lg:flex items-center transition-colors duration-300 ${iconColor} ${hoverColor} p-1 text-[11px] font-normal uppercase tracking-normal`}
                >
                  <span>{t('nav.account')}</span>
                </Link>
              ) : null}
              {/* Cart button — khách vãng lai / chế độ khách cũng cần giỏ hàng để mua */}
              <button
                  id="cart-toggle-btn"
                  onClick={toggleCart}
                  suppressHydrationWarning
                  className={`order-3 lg:order-none relative transition-colors duration-300 ${iconColor} ${hoverColor} p-1 flex items-center text-[11px] font-normal uppercase tracking-normal`}
                >
                  <span className="hidden lg:inline">
                    {t('nav.bag')} {isMounted && totalQty > 0 ? `(${totalQty})` : ''}
                  </span>
                  {/* giỏ: khung hở miệng nét mảnh, số lượng nằm bên trong */}
                  <span className="relative lg:hidden inline-flex">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true">
                      <path d="M3 7v12.5h18V7" />
                    </svg>
                    {isMounted && totalQty > 0 && (
                      <span className="absolute inset-x-0 top-[30%] text-center text-[9px] sm:text-[10px] leading-none tabular-nums">{totalQty}</span>
                    )}
                    <span className="sr-only">{t('nav.bag')}</span>
                  </span>
                </button>
            </div>
          </div>
        </div>
        )}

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
                    placeholder={t('search.placeholder')}
                    aria-label={t('search.aria')}
                    className="w-full bg-transparent border-none outline-none text-black text-[13px] placeholder:uppercase placeholder:text-[11px] placeholder:text-[#8A8A8A] placeholder:tracking-[0.02em]"
                    autoFocus
                  />
                  {/* điện thoại / máy tính bảng: nút X căn phải để đóng ô tìm kiếm */}
                  <button type="button" onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                    aria-label={t('search.close')}
                    className="lg:hidden shrink-0 -mr-2 ml-2 p-2 text-black hover:opacity-60 transition-opacity">
                    <X className="w-4 h-4" strokeWidth={1.25} />
                  </button>
                </form>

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
                        <div className="p-4 text-center text-[10px] sm:text-xs text-gray-500">{t('search.searching')}</div>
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
                              className="flex items-center gap-3 sm:gap-4 px-4 py-3 sm:p-4 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors"
                            >
                              <SiteImage src={product.images[0]} alt={product.name} width={48} height={56} className="w-10 h-12 sm:w-12 sm:h-14 object-cover rounded-sm" />
                              <div className="flex flex-col">
                                <span className="text-[11px] sm:text-sm font-medium text-black line-clamp-1">{product.name}</span>
                                {searchState.aiIds.includes(product._id) && (
                                  <span className="mt-0.5 text-[10px] font-semibold uppercase text-[#6B6B6B]" title={t('search.aiTitle')}>✦ {t('search.aiBadge')}</span>
                                )}
                                <span className="text-[10px] sm:text-xs text-gray-600 mt-1">{formatVND(product.price)}</span>
                              </div>
                            </Link>
                          ))}
                          <Link
                            href={`/shop?search=${encodeURIComponent(searchQuery)}`}
                            onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                            className="p-3.5 sm:p-4 text-center bg-gray-50 text-black text-[10px] sm:text-xs hover:bg-gray-100 transition-colors font-semibold uppercase tracking-widest"
                          >
                            {t('search.viewAll')}
                          </Link>
                        </div>
                      ) : (
                        <div className="p-4 text-center text-[10px] sm:text-xs text-gray-500">{t('search.empty')}</div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </header>

      <FullMenu open={isFullMenuOpen} onClose={closeFullMenu}
        onSearch={() => { setIsFullMenuOpen(false); setSearchPinned(window.innerWidth < 1024); setIsSearchOpen(true); }} />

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
              <SiteImage
                src={img('menu.mobileBackground')}
                alt="" fill sizes="100vw"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            </div>

            {/* Mobile Logo in Menu */}
            <div className="absolute top-6 left-4 sm:left-6 z-10">
              <Logo variant="light" size="md" />
            </div>

            {/* Close Button */}
            <button
              type="button"
              aria-label={t('nav.closeMenu')}
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute top-6 right-8 text-white hover:text-gray-300 transition-colors duration-200 z-10"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>

            <nav className="flex flex-col items-center space-y-8 z-10">
              {promoLinks.length > 0 && (
                <div className="flex flex-col items-center gap-3">
                  {promoLinks.map((link) => (
                    <Link
                      key={link.id}
                      href={link.to}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`max-w-[80vw] truncate text-white uppercase tracking-normal hover:text-gray-300 active:scale-95 transition-all duration-200 ${promoLinks.length > 2 ? 'text-lg font-medium' : 'text-3xl font-bold'}`}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              )}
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
                    {user?.role === 'admin' ? t('nav.dashboard') : t('nav.account')}
                  </Link>
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      logout();
                      router.push('/');
                    }}
                    className="text-white/80 text-lg font-medium uppercase tracking-normal hover:text-white active:scale-95 transition-all duration-200"
                  >
                    {t('nav.logout')}
                  </button>
                </div>
              ) : isGuestMode ? null : (
                <Link
                  href="/auth"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-white/80 text-lg font-medium uppercase tracking-normal hover:text-white active:scale-95 transition-all duration-200"
                >
                  {t('nav.login')}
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
