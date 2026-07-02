"use client";
const ColorSelector = ({ colors = [], selectedColor, onChange }) => {
  return (
    <div className="flex flex-wrap gap-3">
      {colors.map((colorObj) => (
        <button
          key={colorObj.color}
          type="button"
          title={colorObj.colorName}
          onClick={() => onChange(colorObj)}
          className={`relative w-9 h-9 rounded-full transition-all duration-200 hover:scale-110
            ${selectedColor === colorObj.color
              ? 'ring-2 ring-primary-400 ring-offset-2 ring-offset-dark-800 scale-110'
              : 'ring-1 ring-dark-500'
            }`}
          style={{ backgroundColor: colorObj.color }}
        >
          {/* White dot for white/light colors */}
          {colorObj.color === '#FFFFFF' && (
            <span className="absolute inset-0 rounded-full border border-gray-600" />
          )}
        </button>
      ))}
    </div>
  );
};

export default ColorSelector;
