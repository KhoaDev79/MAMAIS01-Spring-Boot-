"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { motion, useAnimation } from 'framer-motion';
import { getFeaturedProductsAPI } from '@/api/productApi';
import ProductCard from '@/components/ProductCard';
import Spinner from '@/components/ui/Spinner';
import WelcomeModal from '@/components/ui/WelcomeModal';
import CollectionCarousel from '@/components/ui/CollectionCarousel';
import { getCollectionsAPI } from '@/api/collectionApi';
import { CATEGORIES } from '@/utils/constants';

const HERO_SLIDES = [
  { tag: 'NEW COLLECTION 2025', title: 'DEFINE YOUR\nSTYLE', sub: 'Explore the latest high fashion collection', cta: 'SHOP NOW', link: '/shop' },
  { tag: 'SUMMER SALE — UP TO 50% OFF', title: 'SUMMER\nESSENTIALS', sub: 'Up to 50% off all summer items', cta: 'DISCOVER', link: '/shop?sort=price&order=asc' },
];


const JumpLink = ({ href, children, className, style }) => {
  const combinedClass = `${className} group relative overflow-hidden flex items-center justify-center`.replace(/\s+/g, ' ').trim();
  return (
    <Link href={href} className={combinedClass} style={style}>
      <span className="transition-transform duration-[400ms] ease-[cubic-bezier(0.76,0,0.24,1)] group-hover:-translate-y-[200%]">
        {children}
      </span>
      <span className="absolute transition-transform duration-[400ms] ease-[cubic-bezier(0.76,0,0.24,1)] translate-y-[200%] group-hover:translate-y-0">
        {children}
      </span>
    </Link>
  );
};

const HomePage = () => {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [collections, setCollections] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [heroIdx, setHeroIdx] = useState(0);
  const [startIndex, setStartIndex] = useState(0);

  const nextSlide = () => {
    if (featuredProducts.length <= 4) return;
    setStartIndex((prev) => (prev + 1 >= featuredProducts.length - 3 ? 0 : prev + 1));
  };

  const prevSlide = () => {
    if (featuredProducts.length <= 4) return;
    setStartIndex((prev) => (prev - 1 < 0 ? Math.max(0, featuredProducts.length - 4) : prev - 1));
  };

  useEffect(() => {
    document.title = 'MAMAIS01';

    // Force scroll to top on reload
    if (typeof window !== 'undefined') {
      window.history.scrollRestoration = 'manual';
      window.scrollTo(0, 0);
    }

    const fetchFeatured = async () => {
      try {
        const [productsRes, collectionsRes] = await Promise.all([
          getFeaturedProductsAPI(),
          getCollectionsAPI({})
        ]);
        setFeaturedProducts(productsRes.data.products || []);
        setCollections(collectionsRes.data.collections || []);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchFeatured();
    const interval = setInterval(() => setHeroIdx((i) => (i + 1) % HERO_SLIDES.length), 5000);
    return () => clearInterval(interval);
  }, []);

  const slide = HERO_SLIDES[heroIdx];

  return (
    <div className="min-h-screen bg-white">
      <WelcomeModal isLoading={isLoading} />
      {/* ─── Hero ─── */}
      <section className="relative h-screen flex flex-col justify-end pb-16 overflow-hidden">
        {/* Background Image */}
        <div className="absolute inset-0 z-0 bg-[#111]">
          <img
            src="https://res.cloudinary.com/bziesgty/image/upload/v1784216323/660728981_18316083463273739_2767582169846288979_n_cqn70z.jpg"
            alt="Fashion Background"
            className="w-full h-full object-cover object-center"
          />
        </div>

        {/* Dark Gradient Overlay for better readability */}
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 via-black/30 to-transparent z-0 pointer-events-none" />

        <div className="relative z-10 w-full text-center mt-auto px-4 mb-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: 'easeInOut' }}
            className="flex flex-col items-center max-w-5xl mx-auto px-4"
          >
            <div className="mb-10 flex flex-col items-center text-center w-full">
              <h2 className="text-white text-4xl md:text-5xl lg:text-[64px] font-normal tracking-normal uppercase drop-shadow-lg" style={{ fontFamily: 'Optima, "Times New Roman", serif', letterSpacing: '0.05em' }}>
                Stressmama summer
              </h2>
            </div>

            <div className="flex flex-row w-full justify-center mt-2">
              {/* Primary CTA */}
              <JumpLink href="/shop" className="w-[280px] md:w-[320px] bg-black text-white text-xs font-normal uppercase tracking-normal py-4 hover:bg-gray-900 transition-colors duration-150">
                SHOP
              </JumpLink>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── Mens / Womens Split Section ─── */}
      <section className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8">
          {/* MENS */}
          <div className="flex flex-col items-center">
            <div className="w-full aspect-[4/5] overflow-hidden bg-[#F5F5F5] mb-6 relative group cursor-pointer">
              <Link href="/shop?gender=nam,unisex" className="block w-full h-full">
                <img
                  src="https://res.cloudinary.com/bziesgty/image/upload/v1785920798/520602190_1196132479195964_3081963841725541482_n_oiqgez.jpg"
                  alt="Shop Mens"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </Link>
            </div>
            <JumpLink href="/shop?gender=nam,unisex" className="w-[80%] max-w-[320px] bg-transparent text-black text-xs font-normal uppercase tracking-normal py-4 transition-colors duration-300" style={{ border: '1px solid black' }}>
              SHOP MENS
            </JumpLink>
          </div>

          {/* WOMENS */}
          <div className="flex flex-col items-center">
            <div className="w-full aspect-[4/5] overflow-hidden bg-[#F5F5F5] mb-6 relative group cursor-pointer">
              <Link href="/shop?gender=nu,unisex" className="block w-full h-full">
                <img
                  src="https://res.cloudinary.com/bziesgty/image/upload/v1785920794/534891348_1196132409195971_1682188736430038741_n_ldjdfw.jpg"
                  alt="Shop Womens"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </Link>
            </div>
            <JumpLink href="/shop?gender=nu,unisex" className="w-[80%] max-w-[320px] bg-transparent text-black text-xs font-normal uppercase tracking-normal py-4 transition-colors duration-300" style={{ border: '1px solid black' }}>
              SHOP WOMENS
            </JumpLink>
          </div>
        </div>
      </section>

      {/* ─── Video Section ─── */}
      <section className="w-full">
        <div className="w-full aspect-[16/9] md:aspect-auto md:h-[85vh] lg:h-[95vh] relative overflow-hidden bg-black group">
          <video
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover scale-[1.35]"
          >
            {/* Video từ Cloudinary của bạn */}
            <source src="https://res.cloudinary.com/bziesgty/video/upload/v1785922891/FSave.com_Reels_Mama-Winter-has-given-her-approval-STRES_Media_788561107483496_001_1080p_ru1zmq.mp4" type="video/mp4" />
          </video>
        </div>
      </section>

      {/* ─── Collections Carousel ─── */}
      {!isLoading && collections.length > 0 && (
        <section className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
          <div className="flex justify-center mb-2">
            <h2 className="text-sm md:text-base font-normal text-[#111] uppercase tracking-normal text-center">
              COLLECTIONS
            </h2>
          </div>
          <CollectionCarousel collections={collections} />
        </section>
      )}


      {/* ─── Second Banner (3 Seamless Images) ─── */}
      <section className="w-full overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 w-full">
          {/* Bạn có thể thay 3 link ảnh dưới đây bằng ảnh của bạn */}
          <img
            src="https://res.cloudinary.com/bziesgty/image/upload/v1785924660/764719523_18332981026273739_6343204300786241289_n_lsmykw.jpg"
            alt="Banner 1"
            className="w-full h-[50vh] md:h-[70vh] object-cover block"
          />
          <img
            src="https://res.cloudinary.com/bziesgty/image/upload/v1785924652/758396234_1484308900378319_2600780570346748470_n_osq5rp.jpg"
            alt="Banner 2"
            className="w-full h-[50vh] md:h-[70vh] object-cover block"
          />
          <img
            src="https://res.cloudinary.com/bziesgty/image/upload/v1785924782/762629700_18332980993273739_538260781484211148_n_xnqfxu.jpg"
            alt="Banner 3"
            className="w-full h-[50vh] md:h-[70vh] object-cover block"
          />
        </div>
      </section>

      {/* ─── New Arrivals ─── */}
      <section className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-12">
        <div className="flex justify-center mb-8">
          <h2 className="text-sm md:text-base font-normal text-[#111] uppercase tracking-normal text-center">
            NEW ARRIVALS
          </h2>
        </div>

        <div className="relative">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Spinner size="lg" />
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
              {featuredProducts.slice(startIndex, startIndex + 4).map((product) => (
                <Link href={`/products/${product.slug}`} key={product._id} className="group cursor-pointer">
                  <div className="relative aspect-square bg-white mb-4 flex items-center justify-center overflow-hidden">
                    <img
                      src={product.images[0]}
                      alt={product.name}
                      className="w-full h-full object-contain scale-110 group-hover:scale-125 transition-transform duration-500"
                    />

                  </div>
                  <div className="text-center">
                    <h3 className="text-[9px] font-black text-black uppercase tracking-normal" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
                      {product.name}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Carousel Arrows */}
          {!isLoading && featuredProducts.length > 4 && (
            <>
              {/* Left Arrow */}
              <div
                onClick={prevSlide}
                className="hidden lg:flex absolute -left-12 top-1/2 -translate-y-1/2 h-12 w-12 items-center justify-center cursor-pointer hover:opacity-50 transition-opacity"
              >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
              </div>

              {/* Right Arrow */}
              <div
                onClick={nextSlide}
                className="hidden lg:flex absolute -right-12 top-1/2 -translate-y-1/2 h-12 w-12 items-center justify-center cursor-pointer hover:opacity-50 transition-opacity"
              >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ─── Footer Banner ─── */}
      <section className="relative w-full flex flex-col md:flex-row">
        {/* Banner 1 */}
        <img
          src="https://res.cloudinary.com/bziesgty/image/upload/v1784218200/705771708_18322567018273739_5545006753633393492_n_s2apjm.jpg"
          alt="Footer Banner 1"
          className="w-full md:w-1/2 h-[40vh] md:h-[60vh] object-cover block"
        />
        {/* Banner 2 */}
        <img
          src="https://res.cloudinary.com/bziesgty/image/upload/v1785944194/705520868_18322567027273739_8118436313203481236_n_sverws.jpg"
          alt="Footer Banner 2"
          className="w-full md:w-1/2 h-[40vh] md:h-[60vh] object-cover block"
        />

        {/* Centered Button */}
        <div className="absolute inset-0 flex items-end justify-center pb-8 md:pb-16 pointer-events-none">
          <Link
            href="/shop"
            className="group pointer-events-auto flex items-center justify-center bg-transparent border border-white text-white text-xs font-normal uppercase tracking-normal w-48 md:w-52 h-[50px] hover:bg-white hover:text-[#111] transition-colors duration-300 overflow-hidden"
          >
            <div className="relative overflow-hidden h-[12px] leading-none">
              <span className="block transition-transform duration-500 ease-out group-hover:-translate-y-full">SHOP NOW</span>
              <span className="block absolute top-full left-0 w-full text-center transition-transform duration-500 ease-out group-hover:-translate-y-full">SHOP NOW</span>
            </div>
          </Link>
        </div>
      </section>


    </div>
  );
};

export default HomePage;
