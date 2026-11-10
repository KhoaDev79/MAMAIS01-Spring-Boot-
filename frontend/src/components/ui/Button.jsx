"use client";
import Spinner from '@/components/ui/Spinner';

const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  type = 'button',
  onClick,
  ...rest
}) => {
  const base = 'inline-flex items-center justify-center gap-2 uppercase tracking-normal font-medium rounded-none transition-all duration-300 disabled:opacity-50 disabled:pointer-events-none border';

  const variants = {
    primary: 'bg-black text-white border-black hover:bg-white hover:text-black',
    outline: 'bg-transparent text-black border-black hover:bg-black hover:text-white',
    ghost: 'bg-transparent text-black border-transparent hover:text-black hover:border-black',
    danger: 'bg-transparent text-red-600 border-red-600 hover:bg-red-600 hover:text-white',
    success: 'bg-transparent text-green-600 border-green-600 hover:bg-green-600 hover:text-white',
    secondary: 'bg-gray-100 text-black border-gray-100 hover:bg-gray-200 hover:border-gray-200',
  };

  const sizes = {
    xs: 'text-xs px-3 py-1.5',
    sm: 'text-sm px-4 py-2',
    md: 'text-sm px-6 py-3',
    lg: 'text-base px-8 py-4',
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || isLoading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {isLoading ? <Spinner size="sm" /> : children}
    </button>
  );
};

export default Button;
