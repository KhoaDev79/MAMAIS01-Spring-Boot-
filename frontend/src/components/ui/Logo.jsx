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
  };

  // Determine color based on variant
  const getTextColor = () => {
    if (variant === 'light') return 'text-white';
    if (variant === 'dark') return 'text-[#111]';
    // auto — depends on isTransparent
    return isTransparent ? 'text-white' : 'text-[#111]';
  };

  const getFadedColor = () => {
    if (variant === 'light') return 'text-white/40';
    if (variant === 'dark') return 'text-[#111]/40';
    return isTransparent ? 'text-white/40' : 'text-[#111]/40';
  };

  // Define gradient based on variant for a glossy/metallic look
  const getGradient = () => {
    if (variant === 'light' || (isTransparent && variant === 'auto')) {
      // Silver/White glossy
      return 'bg-gradient-to-b from-white via-[#e0e0e0] to-[#b0b0b0]';
    }
    // Dark/Chrome glossy
    return 'bg-gradient-to-b from-[#444] via-[#111] to-[#000]';
  };

  const getFadedGradient = () => {
    if (variant === 'light' || (isTransparent && variant === 'auto')) {
      return 'bg-gradient-to-b from-white/40 to-white/20';
    }
    return 'bg-gradient-to-b from-[#111]/40 to-[#111]/20';
  };

  const gradient = getGradient();
  const fadedGradient = getFadedGradient();

  return (
    <span
      className={`group inline-flex items-baseline font-black uppercase select-none ${sizeMap[size]} ${className} drop-shadow-sm`}
      style={{ 
        fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
        letterSpacing: '-0.04em',
        filter: 'drop-shadow(0px 2px 4px rgba(0,0,0,0.15))'
      }}
    >
      {/* Default text */}
      <span className="flex items-baseline group-hover:hidden">
        <span className={`tracking-normal text-transparent bg-clip-text ${gradient}`}>MAMA</span>
        <span className={`tracking-normal text-transparent bg-clip-text ${fadedGradient} px-[0.02em]`}>IS</span>
        <span className={`tracking-normal text-transparent bg-clip-text ${gradient}`}>01</span>
      </span>
      {/* Hover text */}
      <span className={`hidden group-hover:inline-block tracking-normal text-transparent bg-clip-text ${gradient}`}>
        LATUI
      </span>
    </span>
  );
};

export default Logo;
