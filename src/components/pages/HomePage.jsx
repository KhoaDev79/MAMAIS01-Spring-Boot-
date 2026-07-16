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

const CATEGORY_ITEMS = [
  { img: 'https://pos.nvncdn.com/0406df-94299/ps/20251120_jDMJvn7LE3.png?v=1763651462', label: 'SIGNATURE LEATHER TOTE BAG', link: '/shop' },
  { img: 'https://pos.nvncdn.com/0406df-94299/ps/20250730_YU13jbUIW1.jpeg?v=1753866419', label: 'SSMA LEATHER BELT', link: '/shop' },
  { img: 'https://pos.nvncdn.com/0406df-94299/ps/20250730_eGSwgULjfx.jpeg?v=1753866083', label: 'SSMA COWHIDE LEATHER BAG', link: '/shop' },
  { img: 'https://pos.nvncdn.com/0406df-94299/ps/20250810_z2CXe5kAyc.jpeg?v=1754804969', label: 'MAMAFIA EMBELLISHED LEATHER JACKET ', link: '/shop' },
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

        <div className="relative z-10 w-full text-center mt-auto px-4 mb-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: 'easeInOut' }}
            className="flex flex-col items-center max-w-lg mx-auto"
          >
            <div className="mb-10 flex flex-col items-center text-center">
              <h2 className="text-white text-2xl md:text-3xl font-black tracking-[0.5em] uppercase drop-shadow-lg ml-[0.5em]" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
                FALL 26
              </h2>
              <p className="text-[10px] text-white/70 uppercase tracking-wide mt-3 ml-[0.1em]">NEW COLLECTION — NOW AVAILABLE</p>
            </div>

            <div className="flex flex-row gap-3 w-full justify-center">
              {/* Primary CTA */}
              <JumpLink href="/shop" className="flex-1 max-w-[160px] bg-white text-[#111] text-xs font-bold uppercase tracking-wide py-3.5 hover:bg-[#F5F5F5] transition-colors duration-150">
                SHOP
              </JumpLink>
              {/* Secondary CTA */}
              <JumpLink href="/shop" className="flex-1 max-w-[160px] bg-transparent text-white text-xs font-bold uppercase tracking-wide py-3.5 hover:bg-white/10 transition-colors duration-150" style={{ border: '1px solid white' }}>
                NEW ARRIVALS
              </JumpLink>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── Categories ─── */}
      <section className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
          {CATEGORY_ITEMS.map((cat, i) => (
            <motion.div
              key={cat.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.6 }}
              className="text-center group"
            >
              <Link href={cat.link} className="block">
                <div className="aspect-[3/4] overflow-hidden bg-[#E5E7EB] mb-4">
                  <img
                    src={cat.img}
                    alt={cat.label}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
                <h3 className="text-[10px] font-bold text-black uppercase tracking-wide mt-4">
                  {cat.label}
                </h3>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ─── Second Banner ─── */}
      <section className="w-full">
        {/* Desktop: Full wide image */}
        <img
          src="https://pos.nvncdn.com/0406df-94299/bn/20260616_Nc53AyZ7.jpg?v=1781598213"
          alt="Campaign Banner"
          className="hidden md:block w-full h-auto"
        />

        {/* Mobile: Only show left half (1 image) for cleaner look */}
        <div className="md:hidden w-full aspect-[4/5] relative overflow-hidden">
          <img
            src="https://pos.nvncdn.com/0406df-94299/bn/20260616_Nc53AyZ7.jpg?v=1781598213"
            alt="Campaign Banner"
            className="w-full h-full object-cover object-left"
          />
        </div>
      </section>

      {/* ─── New Arrivals ─── */}
      <section className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-20">
        <div className="flex justify-center mb-8">
          <h2 className="text-sm md:text-base font-semibold text-[#111] uppercase tracking-widest text-center">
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
                    <h3 className="text-[9px] font-black text-black uppercase tracking-wide" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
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

      {/* ─── Third Banner (Horizontal Image) ─── */}
      <section className="w-full">
        <img
          src="https://res.cloudinary.com/bziesgty/image/upload/v1784154296/20260715_gufWk62W_jzbgst.jpg"
          alt="Bottom Banner"
          className="w-full h-[50vh] md:h-[80vh] object-cover object-center"
        />
      </section>

      {/* ─── Collections Carousel ─── */}
      {!isLoading && collections.length > 0 && (
        <section className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16">
          <div className="flex justify-center mb-2">
            <h2 className="text-sm md:text-base font-semibold text-[#111] uppercase tracking-widest text-center">
              COLLECTIONS
            </h2>
          </div>
          <CollectionCarousel collections={collections} />
        </section>
      )}

    </div>
  );
};

export default HomePage;
