"use client";
import { useState, useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';;
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { getProductBySlugAPI } from '@/api/productApi';
import ProductRail from '@/components/ProductRail';
import { track } from '@/lib/tracking/tracker';
import useCart from '@/hooks/useCart';
import useAuthStore from '@/store/useAuthStore';
import SizeSelector from '@/components/SizeSelector';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { formatVND, calcDiscount, formatDate } from '@/utils/formatCurrency';
import { CONDITIONS } from '@/utils/constants';
import { sizeText } from '@/utils/sizeLabel';

const Accordion = ({ title, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="w-full py-3 flex items-center gap-2 text-[13px] tracking-normal uppercase text-black font-normal"
      >
        <span>{title}</span>
        <span className="text-base font-light">{isOpen ? '-' : '+'}</span>
      </button>
      <AnimatePresence>
        {isOpen && (
           <motion.div initial={{height:0}} animate={{height:'auto'}} exit={{height:0}} className="overflow-hidden">
             {/* Mọi nội dung accordion: cùng cỡ / màu / viết hoa / khoảng cách đoạn */}
             <div className="pb-4 text-[13px] text-[#333] leading-relaxed uppercase space-y-3">
               {children}
             </div>
           </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const CustomSizeSelector = ({ variants, selectedSize, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  
  return (
    <div className="relative w-full h-full">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full h-full border border-gray-200 p-4 flex justify-between items-center bg-white"
      >
        <span className="text-[10px] uppercase tracking-normal text-gray-700">
          {selectedSize || "Select Size"}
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

const ProductDetailPage = () => {
  const { slug } = useParams();
  const router = useRouter();
  const [product, setProduct] = useState(null);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState('');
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

  useEffect(() => {
    const fetchProduct = async () => {
      if (!slug) return;
      try {
        const { data } = await getProductBySlugAPI(slug);
        setProduct(data.product);
        setRecentlyViewed(rememberRecentlyViewed(data.product));
        document.title = `${data.product.name} — MAMAIS01`;
        track('view_product', {
          productId: data.product._id,
          name: data.product.name,
          category: data.product.category,
          price: data.product.price,
        });

      } catch {
        toast.error('Product not found');
      } finally {
        setIsLoading(false);
      }
    };
    fetchProduct();
    window.scrollTo(0, 0);
  }, [slug]);

  if (!slug || isLoading) return (
    <div className="min-h-screen pt-24 flex justify-center items-center bg-white">
      <Spinner size="lg" />
    </div>
  );

  if (!product) return (
    <div className="min-h-screen pt-24 text-center bg-white">
      <p className="text-black text-xl uppercase tracking-normal">Product not found</p>
      <Link href="/shop" className="btn-outline mt-8 inline-block">Return to Shop</Link>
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
  const inWishlist = isInWishlist(product._id);

  const handleIncrease = () => {
    if (!selectedVariant) {
      toast.error('Vui lòng chọn Size trước (Please select a size first)');
      return;
    }
    if (qty < selectedVariant.stock) {
      setQty(qty + 1);
    } else {
      toast.error(`Rất tiếc, kho chỉ còn ${selectedVariant.stock} sản phẩm (Cannot exceed stock)`);
    }
  };

  const handleDecrease = () => {
    if (qty > 1) {
      setQty(qty - 1);
    }
  };

  const handleAddToCart = () => {
    if (!size) { toast.error('Vui lòng chọn size'); return; }
    if (!isVariantInStock) { toast.error(noSize ? 'Sản phẩm đã hết hàng' : 'Out of stock for this size'); return; }
    
    const addedItem = {
      product: product._id,
      name: product.name,
      image: product.images?.[0] || '',
      price: product.price,
      size,
      qty,
      stock: selectedVariant?.stock || 0,
    };
    
    addToCart(addedItem, { showToast: false, source: 'product_page' });
    
    setAddedItemInfo(addedItem);
    setShowCartModal(true);
  };

  const handleBuyNow = () => {
    if (!size) { toast.error('Vui lòng chọn size'); return; }
    if (!isVariantInStock) { toast.error(noSize ? 'Sản phẩm đã hết hàng' : 'Out of stock for this size'); return; }
    
    addToCart({
      product: product._id,
      name: product.name,
      image: product.images?.[0] || '',
      price: product.price,
      size,
      qty,
      stock: selectedVariant?.stock || 0,
    }, { showToast: false, source: 'buy_now' });
    
    router.push('/checkout');
  };

  return (
    <div className="min-h-screen pt-24 pb-32 bg-white text-black">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main product section */}
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 relative">
          
          {/* Left Column: Image gallery */}
          <div className="w-full lg:w-[60%] flex flex-col gap-1">
            {product.images?.map((img, i) => (
              <div key={i} className="w-full bg-[#FAFAFA]">
                <img
                  src={img}
                  alt={`${product.name} - Image ${i + 1}`}
                  className="w-full h-auto object-cover"
                />
              </div>
            ))}
          </div>

          {/* Right Column: Product info */}
          <div className="w-full lg:w-[40%]">
            <div className="lg:sticky lg:top-28">
              
              <div className="mb-8">
                <p className="text-xs uppercase tracking-normal text-gray-900 mb-3">Stressmama</p>
                <h1 className="text-xl lg:text-2xl font-bold uppercase tracking-tight text-black mb-3">
                  {product.name}
                </h1>

                {/* Price */}
                <div className="flex items-center gap-4 text-sm text-gray-700 font-medium">
                  <span>{formatVND(product.price)}</span>
                  {product.originalPrice > product.price && (
                    <span className="line-through text-gray-400">{formatVND(product.originalPrice)}</span>
                  )}
                </div>
              </div>

              {/* Size (trái) và Quantity (phải) */}
              <div className="flex gap-4 mb-2 h-14">
                {/* Size Selector (ẩn với sản phẩm không chia size) */}
                {!noSize && (
                  <div className="w-1/2 relative h-full">
                    <CustomSizeSelector 
                      variants={product.variants} 
                      selectedSize={selectedSize} 
                      onChange={setSelectedSize} 
                    />
                  </div>
                )}

                {/* Quantity */}
                <div className={`${noSize ? 'w-full' : 'w-1/2'} border border-gray-200 p-4 flex justify-between items-center bg-white h-full`}>
                  <span className="text-[10px] text-gray-500 uppercase tracking-normal">QUANTITY</span>
                  <div className="flex items-center gap-4 text-sm">
                    <button onClick={handleDecrease} className="hover:text-gray-400 transition-colors">-</button>
                    <span>{qty}</span>
                    <button onClick={handleIncrease} className="hover:text-gray-400 transition-colors">+</button>
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-col gap-3 mt-8 mb-8">
                {isProductInStock ? (
                  <>
                    {!isGuestMode && (
                      <button 
                        onClick={handleAddToCart}
                        aria-disabled={!size}
                        title={size ? undefined : 'Vui lòng chọn size trước'}
                        // Chưa chọn size: xám mờ (bấm vẫn nhắc chọn size); đã chọn size: đen rõ
                        className={`w-full py-5 text-xs tracking-normal uppercase text-white transition-colors ${
                          size ? 'bg-[#111] hover:bg-[#333] font-semibold' : 'bg-[#757575] font-normal cursor-not-allowed'
                        }`}
                      >
                        ADD TO CART
                      </button>
                    )}
                  </>
                ) : (
                  <button disabled className="w-full bg-gray-200 text-gray-500 py-5 text-xs font-normal tracking-normal uppercase cursor-not-allowed">
                    SOLD OUT
                  </button>
                )}
              </div>


              {/* Accordions and See More */}
              <div className="mt-12 flex flex-col">
                <Accordion title="DESCRIPTION">
                  <p className="whitespace-pre-line">{product.description}</p>
                  {product.condition && <p>Condition: {CONDITIONS.find(c => c.value === product.condition)?.label || product.condition}</p>}
                  {product.tags && product.tags.length > 0 && <p>Tags: {product.tags.join(', ')}</p>}
                  {!product.condition && (!product.tags || product.tags.length === 0) && (
                    <p>MAMAIS01 Signature Product.</p>
                  )}
                  {/* Bảng size: nằm trong phần mô tả, cùng kiểu chữ — chỉ thêm gạch chân để biết bấm được */}
                  {!noSize && product.sizeGuide?.length > 0 && (
                    <p>
                      <button type="button" onClick={() => setShowSizeGuide(true)}
                        className="uppercase underline underline-offset-4 hover:text-black transition-colors">
                        Size chart
                      </button>
                    </p>
                  )}
                </Accordion>
                <Accordion title="SHIPPING POLICY">
                  <p>Standard shipping takes 3-5 business days. Please allow 1-2 business days for processing.</p>
                </Accordion>

                {/* See More Link */}
                <Link 
                  href={`/shop?category=${product.category || 'all'}`}
                  className="flex items-center gap-2 py-3 text-[13px] font-normal uppercase tracking-normal text-black hover:text-gray-500 transition-colors"
                >
                  <span>SEE MORE FROM {product.category || "SHOP"}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </Link>
              </div>

            </div>
          </div>
        </div>

        {/* ─── Đã xem gần đây (lưu trên trình duyệt) ─── */}
        <ProductRail title="Recently viewed" products={recentlyViewed} />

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
                <h3 className="text-sm font-bold uppercase tracking-normal text-black">SIZE GUIDE</h3>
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
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-normal">SIZE</th>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-normal">WIDTH (CM)</th>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-normal">SLEEVE LENGTH (CM)</th>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-normal">LENGTH (CM)</th>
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
      <Modal isOpen={showCartModal} onClose={() => setShowCartModal(false)} title="ĐÃ THÊM VÀO GIỎ HÀNG" size="md">
        {addedItemInfo && (
          <div className="flex flex-col gap-6">
            <div className="flex gap-4">
              <img src={addedItemInfo.image} alt={addedItemInfo.name} className="w-20 h-24 object-cover" />
              <div className="flex flex-col gap-1 flex-1">
                <h4 className="text-[11px] font-bold uppercase tracking-normal text-[#111] leading-relaxed line-clamp-2">{addedItemInfo.name}</h4>
                {sizeText(addedItemInfo.size) && <p className="text-[10px] uppercase text-[#6B6B6B] tracking-normal mt-1">{sizeText(addedItemInfo.size, 'SIZE: ')}</p>}
                <p className="text-[10px] uppercase text-[#6B6B6B] tracking-normal">SỐ LƯỢNG: {addedItemInfo.qty}</p>
                <p className="text-[11px] font-bold mt-auto text-[#111]">{formatVND(addedItemInfo.price * addedItemInfo.qty)}</p>
              </div>
            </div>
            <div className="flex flex-col gap-3 pt-5" style={{ borderTop: '1px solid #E5E5E5' }}>
              <Button 
                onClick={() => {
                  setShowCartModal(false);
                  openCart();
                }} 
                variant="outline" fullWidth className="py-4 font-bold tracking-normal text-[10px]"
              >
                XEM GIỎ HÀNG
              </Button>
              <Button onClick={() => setShowCartModal(false)} variant="primary" fullWidth className="py-4 font-bold tracking-normal text-[10px]">
                TIẾP TỤC MUA SẮM
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ProductDetailPage;
