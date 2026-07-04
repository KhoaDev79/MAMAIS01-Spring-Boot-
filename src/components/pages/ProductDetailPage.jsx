"use client";
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';;
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { getProductBySlugAPI, getRelatedProductsAPI } from '@/api/productApi';
import useCart from '@/hooks/useCart';
import useAuthStore from '@/store/useAuthStore';
import SizeSelector from '@/components/SizeSelector';
import ColorSelector from '@/components/ColorSelector';
import ProductCard from '@/components/ProductCard';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { formatVND, calcDiscount, formatDate } from '@/utils/formatCurrency';

const ProductDetailPage = () => {
  const { slug } = useParams();
  const router = useRouter();
  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState(null);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState('description');
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [showCartModal, setShowCartModal] = useState(false);
  const [addedItemInfo, setAddedItemInfo] = useState(null);
  const [isGuestMode, setIsGuestMode] = useState(false);

  const { addToCart, openCart } = useCart();
  const { toggleWishlist, isInWishlist, token } = useAuthStore();

  useEffect(() => {
    if (document.cookie.includes('guestMode=true')) {
      setIsGuestMode(true);
    }
    const fetchProduct = async () => {
      if (!slug) return;
      setIsLoading(true);
      try {
        const { data } = await getProductBySlugAPI(slug);
        setProduct(data.product);
        document.title = `${data.product.name} — MAMAIS01`;

        // Fetch related
        const relatedData = await getRelatedProductsAPI(data.product._id);
        setRelatedProducts(relatedData.data.products);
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
      <p className="text-black text-xl uppercase tracking-wide">Product not found</p>
      <Link href="/shop" className="btn-outline mt-8 inline-block">Return to Shop</Link>
    </div>
  );

  // Get unique sizes from variants
  const availableSizes = [...new Set(product.variants.map((v) => v.size))];

  const selectedVariant = product.variants.find(
    (v) => v.size === selectedSize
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
    if (!selectedSize) { toast.error('Please select a size'); return; }
    if (!isVariantInStock) { toast.error('Out of stock for this size'); return; }
    
    const addedItem = {
      product: product._id,
      name: product.name,
      image: product.images?.[0] || '',
      price: product.price,
      size: selectedSize,
      color: selectedVariant?.color || '#000000',
      colorName: selectedVariant?.colorName || 'Đen',
      qty,
      stock: selectedVariant?.stock || 0,
    };
    
    addToCart(addedItem, { showToast: false });
    
    setAddedItemInfo(addedItem);
    setShowCartModal(true);
  };

  const handleBuyNow = () => {
    if (!selectedSize) { toast.error('Please select a size'); return; }
    if (!isVariantInStock) { toast.error('Out of stock for this size'); return; }
    
    addToCart({
      product: product._id,
      name: product.name,
      image: product.images?.[0] || '',
      price: product.price,
      size: selectedSize,
      color: selectedVariant?.color || '#000000',
      colorName: selectedVariant?.colorName || 'Đen',
      qty,
      stock: selectedVariant?.stock || 0,
    }, { showToast: false });
    
    router.push('/checkout');
  };

  return (
    <div className="min-h-screen pt-24 pb-32 bg-white text-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase text-black mb-12">
          <Link href="/" className="hover:text-black transition-colors">HOME</Link>
          <span>/</span>
          <Link href="/shop" className="hover:text-black transition-colors">SHOP</Link>
          <span>/</span>
          <span className="text-black">{product.name}</span>
        </div>

        {/* Main product section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24">
          {/* Image gallery */}
          <div className="space-y-4">
            <motion.div
              key={activeImage}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="aspect-[3/4] bg-[#F5F5F5] overflow-hidden"
            >
              <img
                src={product.images?.[activeImage]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </motion.div>
            {product.images?.length > 1 && (
              <div className="flex gap-4 overflow-x-auto pb-2">
                {product.images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`w-24 h-32 flex-shrink-0 overflow-hidden border transition-all
                      ${i === activeImage ? 'border-black' : 'border-transparent hover:border-gray-300'}`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product info */}
          <div className="space-y-8 lg:pt-10">
            <div>
              <h1 className="text-xl lg:text-2xl font-bold uppercase tracking-tight mb-4">{product.name}</h1>

              {/* Price */}
              <div className="flex items-center gap-4">
                <span className="text-lg font-bold">{formatVND(product.price)}</span>
                {product.originalPrice > product.price && (
                  <>
                    <span className="text-black text-base line-through">{formatVND(product.originalPrice)}</span>
                  </>
                )}
              </div>
            </div>

            <div className="w-full h-px bg-gray-200" />

            {/* Size and Quantity */}
            <div className="relative pt-2">
              {/* Size Guide Link */}
              {product.sizeGuide?.length > 0 && (
                <button onClick={() => setShowSizeGuide(true)} className="absolute top-2 right-0 text-[10px] text-black underline uppercase tracking-wide hover:text-black">
                  Size Guide
                </button>
              )}

              <div className="flex flex-row items-start gap-12">
                {/* Size selector */}
                <div>
                  <div className="flex items-center mb-3 h-4">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-black">
                      SIZE: {selectedSize && <span className="text-black">{selectedSize}</span>}
                    </p>
                  </div>
                <SizeSelector
                  selectedSize={selectedSize}
                  onChange={setSelectedSize}
                  availableSizes={availableSizes}
                />
              </div>

              {/* Quantity selector */}
              <div>
                <div className="flex items-center mb-3 h-4">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-black">
                    QUANTITY
                  </p>
                </div>
                <div className="flex items-center border border-gray-300 rounded-xl w-24 h-9">
                  <button onClick={handleDecrease} className="w-8 h-full flex items-center justify-center text-black hover:text-black transition-colors">-</button>
                  <div className="flex-1 h-full flex items-center justify-center text-xs font-bold">{qty}</div>
                  <button onClick={handleIncrease} className="w-8 h-full flex items-center justify-center text-black hover:text-black transition-colors">+</button>
                </div>
              </div>
            </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col gap-4 pt-4">
              {isProductInStock ? (
                <>
                  {!isGuestMode && (
                    <Button onClick={handleAddToCart} variant="outline" fullWidth className="py-4 font-bold tracking-wide text-xs">
                      ADD TO BAG
                    </Button>
                  )}
                  <Button onClick={handleBuyNow} variant="primary" fullWidth className="py-4 font-bold tracking-wide text-xs bg-black text-white hover:bg-gray-800">
                    BUY NOW
                  </Button>
                </>
              ) : (
                <Button disabled variant="primary" fullWidth className="py-4 font-bold tracking-wide text-xs disabled:opacity-100 cursor-not-allowed">
                  SOLD OUT
                </Button>
              )}
            </div>

            <div className="w-full h-px bg-gray-200 my-8" />

            {/* Details */}
            <div>
               <h3 className="text-xs font-bold uppercase tracking-wide mb-4">DETAILS</h3>
               <p className="text-sm text-black leading-relaxed whitespace-pre-line">
                 {product.description}
               </p>
            </div>

            {/* Condition */}
            {product.condition && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide mb-2 mt-4">CONDITION</h3>
                <p className="text-sm text-black leading-relaxed">
                  {product.condition}
                </p>
              </div>
            )}

            {/* Tags */}
            {product.tags?.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-4">
                {product.tags.map((tag) => (
                  <span key={tag} className="text-[10px] font-bold uppercase tracking-wide border border-gray-200 px-3 py-1">#{tag}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ─── Related ─── */}
        {relatedProducts.length > 0 && (
          <div className="mt-16 border-t border-gray-200 pt-16">
            <h2 className="text-center text-xs font-bold uppercase tracking-wide mb-16">YOU MAY ALSO LIKE</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedProducts.slice(0, 4).map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          </div>
        )}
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
                <h3 className="text-sm font-bold uppercase tracking-wide text-black">SIZE GUIDE</h3>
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
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-wide">SIZE</th>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-wide">WIDTH (CM)</th>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-wide">SLEEVE LENGTH (CM)</th>
                      <th className="border border-gray-200 p-4 font-normal uppercase tracking-wide">LENGTH (CM)</th>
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
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-[#111] leading-relaxed line-clamp-2">{addedItemInfo.name}</h4>
                <p className="text-[10px] uppercase text-[#6B6B6B] tracking-wide mt-1">SIZE: {addedItemInfo.size}</p>
                <p className="text-[10px] uppercase text-[#6B6B6B] tracking-wide">SỐ LƯỢNG: {addedItemInfo.qty}</p>
                <p className="text-[11px] font-bold mt-auto text-[#111]">{formatVND(addedItemInfo.price * addedItemInfo.qty)}</p>
              </div>
            </div>
            <div className="flex flex-col gap-3 pt-5" style={{ borderTop: '1px solid #E5E5E5' }}>
              <Button 
                onClick={() => {
                  setShowCartModal(false);
                  openCart();
                }} 
                variant="outline" fullWidth className="py-4 font-bold tracking-wide text-[10px]"
              >
                XEM GIỎ HÀNG
              </Button>
              <Button onClick={() => setShowCartModal(false)} variant="primary" fullWidth className="py-4 font-bold tracking-wide text-[10px]">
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
