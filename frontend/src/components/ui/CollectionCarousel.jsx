import React, { useCallback, useEffect, useState, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const subscribeResize = (onChange) => {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
};

const CollectionCarousel = ({ collections }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartX = useRef(0);
  const containerRef = useRef(null);

  const total = collections?.length || 0;

  // Auto-scroll every 4 seconds, pause on hover
  useEffect(() => {
    if (isHovered || total <= 1) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, 4000);
    return () => clearInterval(interval);
  }, [isHovered, total]);

  const goTo = useCallback((index) => {
    setActiveIndex(((index % total) + total) % total);
  }, [total]);

  const scrollPrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);
  const scrollNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);

  // Touch/drag support
  const handlePointerDown = (e) => {
    dragStartX.current = e.clientX;
    setIsDragging(false);
  };

  const handlePointerUp = (e) => {
    const delta = e.clientX - dragStartX.current;
    if (Math.abs(delta) > 50) {
      setIsDragging(true);
      if (delta > 0) scrollPrev();
      else scrollNext();
    }
  };

  // Calculate the offset for each item relative to activeIndex
  const getOffset = (index) => {
    let diff = index - activeIndex;
    // Wrap around for infinite loop feel
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    return diff;
  };

  // Responsive sizing: đọc chiều rộng cửa sổ, tự cập nhật khi đổi kích thước
  // (trên server / lúc hydrate coi như màn hình lớn, giống giá trị mặc định trước đây)
  const viewportWidth = useSyncExternalStore(subscribeResize, () => window.innerWidth, () => 1280);
  const isMobile = viewportWidth < 640;
  const isTablet = viewportWidth >= 640 && viewportWidth < 1024;

  // Đặt sau tất cả hook: hook phải được gọi cùng thứ tự ở mọi lần render
  if (!collections || total === 0) return null;

  // Responsive card dimensions
  const cardWidth = isMobile ? 180 : isTablet ? 230 : 280;
  const cardHeight = isMobile ? 240 : isTablet ? 305 : 370;
  const containerHeight = isMobile ? 300 : isTablet ? 360 : 420;
  const spacing = isMobile ? 120 : isTablet ? 170 : 220;
  const depthStep = isMobile ? 60 : isTablet ? 90 : 120;
  const rotateStep = isMobile ? 20 : 15;

  return (
    <div
      className="relative w-full"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Carousel Container */}
      <div
        ref={containerRef}
        className="relative mx-auto overflow-hidden"
        style={{ height: `${containerHeight}px`, maxWidth: '1200px' }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <div className="absolute inset-0" style={{ perspective: '1200px' }}>
          {collections.map((col, index) => {
            const offset = getOffset(index);
            const absOffset = Math.abs(offset);

            // Only render visible items (within range of 3)
            if (absOffset > 3) return null;

            // Transform calculations
            const translateX = offset * spacing;
            const translateZ = -absOffset * depthStep;
            const rotateY = offset * -rotateStep;
            const scale = 1 - absOffset * 0.12;
            const opacity = absOffset === 0 ? 1 : absOffset === 1 ? 0.75 : absOffset === 2 ? 0.5 : 0.3;
            const zIndex = 50 - absOffset * 10;

            return (
              <div
                key={col._id || index}
                className="absolute left-1/2 top-1/2 cursor-pointer"
                style={{
                  width: `${cardWidth}px`,
                  height: `${cardHeight}px`,
                  marginLeft: `${-cardWidth / 2}px`,
                  marginTop: `${-cardHeight / 2}px`,
                  transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                  opacity,
                  zIndex,
                  transition: 'all 0.5s cubic-bezier(0.25, 0.1, 0.25, 1)',
                  transformStyle: 'preserve-3d',
                }}
                onClick={(e) => {
                  if (offset !== 0) {
                    e.preventDefault();
                    goTo(index);
                  }
                }}
              >
                <Link
                  href={col.link || '/shop'}
                  className="block w-full h-full relative overflow-hidden"
                  onClick={(e) => { if (offset !== 0 || isDragging) e.preventDefault(); }}
                  style={{
                    boxShadow: offset === 0
                      ? '0 25px 50px rgba(0,0,0,0.25)'
                      : '0 10px 30px rgba(0,0,0,0.15)',
                  }}
                >
                  <img
                    src={col.imageUrl}
                    alt={col.title}
                    className="w-full h-full object-cover select-none"
                    draggable={false}
                  />
                  {/* Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

                  {/* Title */}
                  <div className="absolute bottom-0 left-0 w-full p-4 text-white text-center">
                    <h3 className="text-xs font-bold uppercase tracking-normal drop-shadow-lg">
                      {col.title}
                    </h3>
                  </div>

                  {/* Active border indicator */}
                  {offset === 0 && (
                    <div className="absolute inset-0 border-2 border-white/30 pointer-events-none" />
                  )}
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      {/* Navigation arrows */}
      <button
        onClick={scrollPrev}
        className="hidden md:flex absolute left-4 md:left-8 top-1/2 -translate-y-1/2 w-10 h-10 border border-[#E5E5E5] bg-white rounded-full items-center justify-center text-[#111] hover:bg-[#111] hover:text-white transition-colors duration-150 z-[60] opacity-0 group-hover:opacity-100"
        style={{ opacity: isHovered ? 1 : 0, transition: 'opacity 0.2s' }}
      >
        <ChevronLeft size={16} strokeWidth={1.5} />
      </button>
      <button
        onClick={scrollNext}
        className="hidden md:flex absolute right-4 md:right-8 top-1/2 -translate-y-1/2 w-10 h-10 border border-[#E5E5E5] bg-white rounded-full items-center justify-center text-[#111] hover:bg-[#111] hover:text-white transition-colors duration-150 z-[60] opacity-0 group-hover:opacity-100"
        style={{ opacity: isHovered ? 1 : 0, transition: 'opacity 0.2s' }}
      >
        <ChevronRight size={16} strokeWidth={1.5} />
      </button>

      {/* Dots */}
      <div className="flex justify-center items-center gap-1.5 mt-6">
        {collections.map((_, index) => (
          <button
            key={index}
            onClick={() => goTo(index)}
            className={`h-1 transition-all duration-300 rounded-full ${index === activeIndex ? 'w-4 bg-[#111]' : 'w-1 bg-[#D4D4D4]'
              }`}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>
    </div>
  );
};

export default CollectionCarousel;
