"use client";
import { useState, useEffect, useEffectEvent, useSyncExternalStore } from 'react';
import { useT } from '@/i18n/LanguageProvider';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { getProductBySlugAPI } from '@/api/productApi';
import ProductRail from '@/components/ProductRail';
import { track } from '@/lib/tracking/tracker';
import useCart from '@/hooks/useCart';
import useAuthStore from '@/store/useAuthStore';
import SizeSelector from '@/components/SizeSelector';
import FieldError from '@/components/ui/FieldError';
import { focusInvalid } from '@/utils/fieldErrors';
import ProductLoading from '@/components/product/ProductLoading';
import { getPreview } from '@/lib/productPreview';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { formatVND, calcDiscount, formatDate } from '@/utils/formatCurrency';
import { cartPromoFields } from '@/utils/cartPricing';
import { sizeText } from '@/utils/sizeLabel';
import SiteImage from '@/components/ui/SiteImage';
import ProductGallery from '@/components/product/ProductGallery';

const Accordion = ({ title, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="w-full py-2.5 sm:py-3 flex items-center gap-2 text-[11px] sm:text-[13px] tracking-normal uppercase text-black font-normal"
      >
        <span>{title}</span>
        <span className="text-[11px] sm:text-base font-light">{isOpen ? '-' : '+'}</span>
      </button>
      <AnimatePresence>
        {isOpen && (
           <motion.div initial={{height:0}} animate={{height:'auto'}} exit={{height:0}} className="overflow-hidden">
             {/* Mọi nội dung accordion: cùng cỡ / màu / viết hoa / khoảng cách đoạn */}
             <div className="pb-4 text-[11px] sm:text-[13px] text-[#333] leading-relaxed uppercase space-y-3">
               {children}
             </div>
           </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/** isOpen / setIsOpen do trang giữ: bấm Thêm vào giỏ khi chưa chọn size → tự mở danh sách size. */
const CustomSizeSelector = ({ variants, selectedSize, onChange, isOpen, setIsOpen, invalid, errorId }) => {
  const { t } = useT();
  
  return (
    <div className="relative w-full h-full">
      <button 
        type="button"
        id="pdp-size"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-describedby={invalid ? errorId : undefined}
        className={`w-full h-full border p-3 sm:p-4 flex justify-between items-center bg-white transition-colors ${invalid ? 'field-invalid' : 'border-gray-200'}`}
      >
        <span className={`text-[10px] uppercase tracking-normal ${invalid ? 'text-[#DC2626]' : 'text-gray-700'}`}>
          {selectedSize || t('product.selectSize')}
        </span>
        <svg 
          width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" 
          className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        >
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -5 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 w-full mt-[-1px] bg-gray-200 border border-gray-200 z-50 grid grid-cols-4 gap-[1px]"
          >
            {variants.map((v, i) => {
              const isOutOfStock = v.stock <= 0;
              const isSelected = selectedSize === v.size;
              return (
                <button
                  key={i}
                  disabled={isOutOfStock}
                  onClick={() => {
                    onChange(v.size);
                    setIsOpen(false);
                  }}
                  className={`
                    bg-white relative p-4 text-[11px] font-medium tracking-normal uppercase flex items-center justify-center min-h-[50px]
                    ${isOutOfStock ? 'text-gray-400 cursor-not-allowed' : 'text-black hover:bg-gray-50'}
                    ${isSelected ? 'bg-gray-100' : ''}
                  `}
                >
                  {v.size}
                  {isOutOfStock && (
                    <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none">
                      <div className="w-[150%] h-[1px] bg-gray-400 rotate-[-30deg]"></div>
                    </div>
                  )}
                </button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const subscribeNothing = () => () => {};
const readGuestCookie = () => document.cookie.includes('guestMode=true');

/**
 * Lưu sản phẩm vừa xem vào đầu danh sách "đã xem gần đây" (localStorage, tối đa 8)
 * và trả về tối đa 8 sản phẩm đã xem TRƯỚC đó để hiển thị.
 */
const rememberRecentlyViewed = (product) => {
  try {
    const stored = JSON.parse(localStorage.getItem('recentlyViewed') || '[]');
    // Remove current product from history if it exists
    const filtered = stored.filter(p => p._id !== product._id);

    // Save current product to front
    const updated = [{
      _id: product._id,
      name: product.name,
      price: product.price,
      originalPrice: product.originalPrice,
      images: product.images,
      slug: product.slug,
      category: product.category,
    }, ...filtered].slice(0, 8); // Keep up to 8

    localStorage.setItem('recentlyViewed', JSON.stringify(updated));
    return filtered.slice(0, 8);
  } catch (e) {
    console.error("Error managing recently viewed", e);
    return [];
  }
};

/**
 * `initialProduct`: sản phẩm server đã lấy sẵn (page.js) → vẽ ngay, không hỏi lại backend. null (backend lỗi / chậm)
 * → tự tải ở trình duyệt như cũ.
 */
const ProductDetailPage = ({ initialProduct = null }) => {
  const { t } = useT();
  const { slug } = useParams();
  const router = useRouter();
  const [product, setProduct] = useState(initialProduct);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [isLoading, setIsLoading] = useState(!initialProduct);
  // Ảnh thẻ sản phẩm vừa bấm (đã có trong cache) → nền tạm cho ảnh đầu tiên tới khi bản nét tải xong
  const [preview] = useState(() => getPreview(slug));
  // Đã chạy trên trình duyệt chưa: trên server + lần vẽ đầu (hydrate) chưa biết danh sách yêu thích (lưu ở localStorage)
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const [selectedSize, setSelectedSizeState] = useState('');
  const [sizeOpen, setSizeOpen] = useState(false);
  const [sizeError, setSizeError] = useState('');
  const setSelectedSize = (v) => { setSelectedSizeState(v); setSizeError(''); };
  // Chưa chọn size → ô size tô đỏ + rung + focus, kèm dòng nhắc ngay dưới. KHÔNG tự mở danh sách size:
  // khách sẽ bấm "Chọn size" ngay sau đó → nếu đã mở sẵn thì cú bấm lại ĐÓNG danh sách (gây khó hiểu)
  const requireSize = () => {
    setSizeError(t('product.selectSizeFirst'));
    requestAnimationFrame(() => focusInvalid('pdp-size'));
  };
  const [qty, setQty] = useState(1);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [showCartModal, setShowCartModal] = useState(false);
  const [addedItemInfo, setAddedItemInfo] = useState(null);
  // Chế độ khách (đọc cookie trên trình duyệt; trên server = false như trước)
  const isGuestMode = useSyncExternalStore(subscribeNothing, readGuestCookie, () => false);

  // Đổi sang sản phẩm khác (bấm sản phẩm liên quan) → hiện lại trạng thái đang tải
  const [prevSlug, setPrevSlug] = useState(slug);
  if (slug !== prevSlug) {
    setPrevSlug(slug);
    setIsLoading(true);
  }

  const { addToCart, openCart } = useCart();
  const { toggleWishlist, isInWishlist, token } = useAuthStore();
  const [wishBusy, setWishBusy] = useState(false);

  // Báo lỗi bằng ngôn ngữ hiện tại; là Effect Event → đổi ngôn ngữ KHÔNG làm effect tải sản phẩm chạy lại
  // (tránh tải lại, cuộn lên đầu và ghi trùng sự kiện view_product)
  const notifyNotFound = useEffectEvent(() => toast.error(t('product.notFound')));

  useEffect(() => {
    const opened = (p) => {
      setRecentlyViewed(rememberRecentlyViewed(p));
      document.title = `${p.name} — MAMAÉ Atelier`;
      track('view_product', { productId: p._id, name: p.name, category: p.category, price: p.price });
    };
    const fetchProduct = async () => {
      if (!slug) return;
      // server đã gửi kèm sản phẩm → dùng luôn
      if (initialProduct) {
        setProduct(initialProduct);
        opened(initialProduct);
        setIsLoading(false);
        return;
      }
      try {
        const { data } = await getProductBySlugAPI(slug);
        setProduct(data.product);
        opened(data.product);
      } catch {
        notifyNotFound();
      } finally {
        setIsLoading(false);
      }
    };
    fetchProduct();
    window.scrollTo({ top: 0, behavior: 'instant' }); // nhảy thẳng lên đầu, không trượt (html đang scroll-behavior: smooth)
  }, [slug, initialProduct]);

  // đang tải → khung xương đúng bố cục trang (không nhảy bố cục khi dữ liệu về)
  if (!slug || isLoading) return <ProductLoading />;

  if (!product) return (
    <div className="min-h-screen pt-24 text-center bg-white">
      <p className="text-black text-[14px] sm:text-xl uppercase tracking-normal">{t('product.notFound')}</p>
      <Link href="/shop" className="btn-outline mt-8 inline-block">{t('product.backToShop')}</Link>
    </div>
  );

  // Get unique sizes from variants
  const availableSizes = [...new Set(product.variants.map((v) => v.size))];

  // Sản phẩm không chia size (vd phụ kiện): không có ô chọn size, tự dùng biến thể duy nhất — khách chỉ chọn số lượng
  const noSize = product.hasSizes === false;
  const size = noSize ? (product.variants.find((v) => v.size === 'ONE SIZE') || product.variants[0])?.size || '' : selectedSize;
  const selectedVariant = product.variants.find(
    (v) => v.size === size
  );
  const isVariantInStock = selectedVariant ? selectedVariant.stock > 0 : false;
  const isProductInStock = product.variants.reduce((sum, v) => sum + (v.stock || 0), 0) > 0;
  const discount = calcDiscount(product.price, product.originalPrice);
  const inWishlist = hydrated && isInWishlist(product._id);

  const handleIncrease = () => {
    if (!selectedVariant) {
      requireSize();
      return;
    }
    if (qty < selectedVariant.stock) {
      setQty(qty + 1);
    } else {
      toast.error(t('product.stockLimit', { n: selectedVariant.stock }));
    }
  };

  const handleDecrease = () => {
    if (qty > 1) {
      setQty(qty - 1);
    }
  };

  // Yêu thích: chưa đăng nhập → sang trang đăng nhập rồi quay lại đúng sản phẩm này
  const handleWishlist = async () => {
    if (!token) { router.push(`/auth?from=${encodeURIComponent(`/products/${slug}`)}`); return; }
    setWishBusy(true);
    const ok = await toggleWishlist(product._id);
    setWishBusy(false);
    if (!ok) toast.error(t('product.wishFail'));
    else toast.success(inWishlist ? t('product.wishRemoved') : t('product.wishAdded'));
  };

  const handleAddToCart = () => {
    if (!size) { requireSize(); return; }
    if (!isVariantInStock) { toast.error(noSize ? t('product.soldOutItem') : t('product.soldOutSize')); return; }
    
    const addedItem = {
      product: product._id,
      name: product.name,
      image: product.images?.[0] || '',
      price: product.price,
      ...cartPromoFields(product),
      size,
      qty,
      stock: selectedVariant?.stock || 0,
    };
    
    if (!addToCart(addedItem, { showToast: false, source: 'product_page' })) return;
    
    setAddedItemInfo(addedItem);
    setShowCartModal(true);
  };

  const handleBuyNow = () => {
    if (!size) { requireSize(); return; }
    if (!isVariantInStock) { toast.error(noSize ? t('product.soldOutItem') : t('product.soldOutSize')); return; }
    
    const added = addToCart({
      product: product._id,
      name: product.name,
      image: product.images?.[0] || '',
      price: product.price,
      ...cartPromoFields(product),
      size,
      qty,
      stock: selectedVariant?.stock || 0,
    }, { showToast: false, source: 'buy_now' });
    if (!added) return;

    router.push('/checkout');
  };

  return (
    <div className="min-h-screen pt-24 pb-10 sm:pb-32 bg-white text-black">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main product section */}
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 relative">
          
          {/* Left Column: Image gallery — mobile vuốt ngang, desktop xếp dọc + kính lúp */}
          <ProductGallery images={product.images || []} name={product.name}
            placeholder={preview?.cardSrc} placeholderFor={preview?.image} />

          {/* Right Column: Product info */}
          <div className="w-full lg:w-[40%]">
            <div className="lg:sticky lg:top-28">
              
              <div className="mb-8">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <h1 className="text-[16px] sm:text-xl lg:text-2xl font-bold uppercase tracking-tight text-black">
                    {product.name}
                  </h1>
                  {!isGuestMode && (
                    <button
                      type="button"
                      onClick={handleWishlist}
                      disabled={wishBusy}
                      aria-pressed={inWishlist}
                      aria-label={inWishlist ? t('product.wishRemove') : t('product.wishAdd')}
                      title={inWishlist ? t('product.wishRemove') : t('product.wishAdd')}
                      className="-mr-2 -mt-[6px] sm:-mt-[5px] lg:-mt-1 shrink-0 p-2 text-[#111] hover:opacity-60 transition-opacity disabled:opacity-40"
                    >
                      <Heart size={22} strokeWidth={1.25} className="w-5 h-5 sm:w-[22px] sm:h-[22px]" fill={inWishlist ? 'currentColor' : 'none'} />
                    </button>
                  )}
                </div>

                {/* Price */}
                <div className="flex items-center gap-4 text-[11px] sm:text-sm text-gray-700 font-medium">
                  {/* Đang khuyến mãi: giá gốc gạch ngang đứng TRƯỚC, giá sau giảm sau (sản phẩm khác giữ cách hiển thị cũ) */}
                  {product.promotion && product.originalPrice > product.price && (
                    <span className="line-through text-gray-400">{formatVND(product.originalPrice)}</span>
                  )}
                  <span className={product.promotion ? 'text-[#111]' : ''}>{formatVND(product.price)}</span>
                  {!product.promotion && product.originalPrice > product.price && (
                    <span className="line-through text-gray-400">{formatVND(product.originalPrice)}</span>
                  )}
                  {product.promotion && discount > 0 && <span className="inline-flex items-center bg-[#D0021B] px-1.5 py-[3px] text-[10px] sm:text-[11px] font-medium leading-none text-white tabular-nums">-{discount}%</span>}
                </div>
                {/* Đang trong chương trình khuyến mãi: tên chương trình (bấm → trang chương trình) */}
                {product.promotion && (
                  <Link href={`/promotions/${product.promotion.slug}`}
                    className="mt-2 inline-block text-[10px] sm:text-[11px] uppercase tracking-[0.06em] text-[#111] underline underline-offset-4 hover:opacity-60 transition-opacity">
                    {product.promotion.name}
                  </Link>
                )}
              </div>

              {/* Size (trái) và Quantity (phải) */}
              <div className="flex gap-3 sm:gap-4 mb-2 h-12 sm:h-14">
                {/* Size Selector (ẩn với sản phẩm không chia size) */}
                {!noSize && (
                  <div className="w-1/2 relative h-full">
                    <CustomSizeSelector 
                      variants={product.variants} 
                      selectedSize={selectedSize} 
                      onChange={setSelectedSize} 
                      isOpen={sizeOpen}
                      setIsOpen={setSizeOpen}
                      invalid={!!sizeError}
                      errorId="pdp-size-error"
                    />
                  </div>
                )}

                {/* Quantity */}
                <div className={`${noSize ? 'w-full' : 'w-1/2'} border border-gray-200 p-3 sm:p-4 flex justify-between items-center bg-white h-full`}>
                  <span className="text-[10px] text-gray-500 uppercase tracking-normal">{t('product.quantity')}</span>
                  <div className="flex items-center gap-4 text-[11px] sm:text-sm">
                    <button onClick={handleDecrease} className="hover:text-gray-400 transition-colors">-</button>
                    <span>{qty}</span>
                    <button onClick={handleIncrease} className="hover:text-gray-400 transition-colors">+</button>
                  </div>
                </div>
              </div>

              <FieldError id="pdp-size-error">{sizeError}</FieldError>

              {/* Action buttons */}
              <div className="flex flex-col gap-3 mt-8 mb-8">
                {isProductInStock ? (
                  <>
                    {/* Khách vãng lai (kể cả chế độ khách) cũng mua được: thêm vào giỏ hoặc Mua ngay → thanh toán */}
                    <button
                      onClick={handleAddToCart}
                      aria-disabled={!size}
                      title={size ? undefined : t('product.selectSizeFirst')}
                      // Chưa chọn size: xám mờ (bấm vẫn nhắc chọn size); đã chọn size: đen rõ
                      className={`w-full py-4 sm:py-5 text-[10px] sm:text-xs tracking-normal uppercase text-white transition-colors ${
                        size ? 'bg-[#111] hover:bg-[#333] font-semibold' : 'bg-[#757575] font-normal cursor-not-allowed'
                      }`}
                    >
                      {t('product.addToCart')}
                    </button>
                    <button
                      onClick={handleBuyNow}
                      aria-disabled={!size}
                      title={size ? undefined : t('product.selectSizeFirst')}
                      className="w-full py-4 sm:py-5 text-[10px] sm:text-xs tracking-normal uppercase font-semibold border border-[#111] text-[#111] bg-white hover:bg-[#F5F5F5] transition-colors"
                    >
                      {t('product.buyNow')}
                    </button>
                  </>
                ) : (
                  <button disabled className="w-full bg-gray-200 text-gray-500 py-4 sm:py-5 text-[10px] sm:text-xs font-normal tracking-normal uppercase cursor-not-allowed">
                    {t('product.soldOut')}
                  </button>
                )}
              </div>


              {/* Accordions and See More */}
              <div className="mt-8 sm:mt-12 flex flex-col">
                <Accordion title={t('product.description')}>
                  <p className="whitespace-pre-line">{product.description}</p>
                  {product.tags && product.tags.length > 0 && <p>{t('product.tags')}: {product.tags.join(', ')}</p>}
                  {(!product.tags || product.tags.length === 0) && (
                    <p>{t('product.signature')}</p>
                  )}
                  {/* Bảng size: nằm trong phần mô tả, cùng kiểu chữ — chỉ thêm gạch chân để biết bấm được */}
                  {!noSize && product.sizeGuide?.length > 0 && (
                    <p>
                      <button type="button" onClick={() => setShowSizeGuide(true)}
                        className="uppercase underline underline-offset-4 hover:text-black transition-colors">
                        {t('product.sizeChart')}
                      </button>
                    </p>
                  )}
                </Accordion>
                <Accordion title={t('product.shippingPolicy')}>
                  <p>{t('product.shippingText')}</p>
                </Accordion>
                <Accordion title={t('product.returnsPolicy')}>
                  <p>{t('product.returnsText')}</p>
                  <p>
                    <Link href="/help" className="uppercase underline underline-offset-4 hover:text-black transition-colors">{t('product.returnsMore')}</Link>
                  </p>
                </Accordion>

                {/* See More Link */}
                <Link 
                  href={`/shop?category=${product.category || 'all'}`}
                  className="flex items-center gap-2 py-2.5 sm:py-3 text-[11px] sm:text-[13px] font-normal uppercase tracking-normal text-black hover:text-gray-500 transition-colors"
                >
                  <span>{t('product.seeMore', {
                    // tên danh mục đã dịch; chưa có bản dịch → giữ tên gốc
                    cat: !product.category ? t('product.shop')
                      : t(`shop.productCategories.${product.category}`) === `shop.productCategories.${product.category}`
                        ? product.category : t(`shop.productCategories.${product.category}`),
                  })}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </Link>
              </div>

            </div>
          </div>
        </div>

        {/* ─── Đã xem gần đây (lưu trên trình duyệt) ─── */}
        <ProductRail title={t('product.recentlyViewed')} products={recentlyViewed} />

      </div>

      {/* Size Guide Modal */}
      <AnimatePresence>
        {showSizeGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSizeGuide(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-3xl bg-white rounded-xl shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="relative flex items-center justify-center p-4">
                <h3 className="text-[12px] sm:text-sm font-bold uppercase tracking-normal text-black">{t('product.sizeGuide')}</h3>
                <button
                  onClick={() => setShowSizeGuide(false)}
                  className="absolute right-4 text-black hover:text-black transition-colors"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              </div>
              <div className="w-full h-px bg-gray-200" />

              {/* Content */}
              <div className="p-8 overflow-x-auto">
                <table className="w-full text-center border-collapse border border-gray-200 text-xs text-black">
                  <thead>
                    <tr>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-normal">{t('product.colSize')}</th>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-normal">{t('product.colWidth')}</th>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-normal">{t('product.colSleeve')}</th>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-normal">{t('product.colLength')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {product.sizeGuide?.map((sg, i) => (
                      <tr key={i}>
                        <td className="border border-gray-200 p-4 text-gray-700 font-medium">{sg.size}</td>
                        <td className="border border-gray-200 p-4">{sg.width}</td>
                        <td className="border border-gray-200 p-4">{sg.sleeveLength}</td>
                        <td className="border border-gray-200 p-4">{sg.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Added to Cart Modal */}
      <Modal isOpen={showCartModal} onClose={() => setShowCartModal(false)} title={t('product.addedTitle')} size="md">
        {addedItemInfo && (
          <div className="flex flex-col gap-5 sm:gap-6">
            <div className="flex gap-4">
              <SiteImage src={addedItemInfo.image} alt={addedItemInfo.name} width={80} height={96} className="w-16 h-20 sm:w-20 sm:h-24 object-cover" />
              <div className="flex flex-col gap-1 flex-1">
                <h4 className="text-[11px] font-bold uppercase tracking-normal text-[#111] leading-relaxed line-clamp-2">{addedItemInfo.name}</h4>
                {sizeText(addedItemInfo.size) && <p className="text-[10px] uppercase text-[#6B6B6B] tracking-normal mt-1">{sizeText(addedItemInfo.size, 'SIZE: ')}</p>}
                <p className="text-[10px] uppercase text-[#6B6B6B] tracking-normal">{t('product.qty', { n: addedItemInfo.qty })}</p>
                <p className="text-[11px] font-bold mt-auto text-[#111]">{formatVND(addedItemInfo.price * addedItemInfo.qty)}</p>
              </div>
            </div>
            <div className="flex flex-col gap-3 pt-4 sm:pt-5" style={{ borderTop: '1px solid #E5E5E5' }}>
              <Button 
                onClick={() => {
                  setShowCartModal(false);
                  openCart();
                }} 
                variant="outline" fullWidth className="py-4 font-bold tracking-normal text-[10px]"
              >
                {t('product.viewCart')}
              </Button>
              <Button onClick={() => setShowCartModal(false)} variant="primary" fullWidth className="py-4 font-bold tracking-normal text-[10px]">
                {t('product.continue')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ProductDetailPage;
