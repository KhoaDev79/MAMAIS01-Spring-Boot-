"use client";
/**
 * MAMAIS01 — Premium Wordmark Component
 */

const Logo = ({
  variant = 'dark',   // 'dark' | 'light' | 'auto'
  size = 'md',        // 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className = '',
  isTransparent = false, // for Header auto variant
}) => {
  const sizeMap = {
    xs: 'text-[10px]',
    sm: 'text-xs',
    md: 'text-xl md:text-2xl',
    lg: 'text-2xl md:text-3xl',
    xl: 'text-3xl lg:text-4xl',
    // Logo cỡ lớn ở trang đăng nhập (bố cục chia đôi)
    hero: 'text-[56px] sm:text-[84px] lg:text-[clamp(72px,7.2vw,124px)] leading-[0.9]',
  };

  const light = variant === 'light' || (isTransparent && variant === 'auto');
  // Ánh kim: bạc / trắng trên nền tối, chrome đen trên nền sáng
  const gradient = light
    ? 'bg-gradient-to-b from-white via-[#e0e0e0] to-[#b0b0b0]'
    : 'bg-gradient-to-b from-[#444] via-[#111] to-[#000]';
  const fadedGradient = light
    ? 'bg-gradient-to-b from-white/40 to-white/20'
    : 'bg-gradient-to-b from-[#111]/40 to-[#111]/20';

  return (
    <span
      className={`inline-flex items-baseline font-black uppercase select-none ${sizeMap[size]} ${className} drop-shadow-sm`}
      style={{
        fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
        letterSpacing: '-0.04em',
        filter: 'drop-shadow(0px 2px 4px rgba(0,0,0,0.15))'
      }}
    >
      <span className="flex items-baseline">
        <span className={`tracking-normal text-transparent bg-clip-text ${gradient}`}>MAMA</span>
        <span className={`tracking-normal text-transparent bg-clip-text ${fadedGradient} px-[0.02em]`}>IS</span>
        <span className={`tracking-normal text-transparent bg-clip-text ${gradient}`}>01</span>
      </span>
    </span>
  );
};

export default Logo;
