"use client";
import { SIZES } from '@/utils/constants';

const SizeSelector = ({ selectedSize, onChange, availableSizes = SIZES, disabled = false }) => {
  return (
    <div className="flex flex-wrap gap-2">
      {availableSizes.map((size) => (
        <button
          key={size}
          type="button"
          disabled={disabled}
          onClick={() => onChange(selectedSize === size ? '' : size)}
          className={`min-w-[36px] h-9 px-3 rounded-xl border text-xs font-semibold transition-all duration-200
            ${selectedSize === size
              ? 'border-primary-500 bg-primary-500/20 text-primary-300'
              : 'border-dark-500 text-black hover:border-primary-500/50 hover:text-gray-200'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {size}
        </button>
      ))}
    </div>
  );
};

export default SizeSelector;
