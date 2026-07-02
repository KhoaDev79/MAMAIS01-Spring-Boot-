"use client";
import { SIZES } from '@/utils/constants';

const COLORS_LIST = [
  { value: 'Green', label: 'Green', hex: '#27AE60' },
  { value: 'Grey & silver', label: 'Grey & silver', hex: '#808080' },
  { value: 'Red', label: 'Red', hex: '#C0392B' },
  { value: 'Silver', label: 'Silver', hex: '#C0C0C0' },
  { value: 'White', label: 'White', hex: '#FFFFFF' },
  { value: 'Yellow', label: 'Yellow', hex: '#F1C40F' },
];

const MOCK_LINES = ['3XL', '6XL', 'Basketball', 'Hamptons', 'Jet', 'Monday', 'Pocket', 'Radar', 'Runner', 'Speed'];

const FilterSidebar = ({ filters, setFilter, clearFilters, onClose }) => {
  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-black">
        <div className="flex-1"></div>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-black">FILTER</h3>
        <div className="flex-1 flex justify-end">
          <button onClick={onClose} className="p-2 text-black hover:opacity-50">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        
        {/* Colors */}
        <div className="p-6 border-b border-black">
           <div className="grid grid-cols-2 gap-2">
             {COLORS_LIST.map((c) => {
                const currentColors = filters.colors ? filters.colors.split(',') : [];
                const active = currentColors.includes(c.value);
                return (
                  <button
                    key={c.value}
                    onClick={() => {
                      const newColors = active
                        ? currentColors.filter((x) => x !== c.value)
                        : [...currentColors, c.value];
                      setFilter('colors', newColors.join(','));
                    }}
                    className={`flex items-center gap-4 p-2 border ${active ? 'border-black' : 'border-gray-200'} hover:border-black transition-colors`}
                  >
                    <span className="w-6 h-6 border border-gray-200 flex-shrink-0" style={{ backgroundColor: c.hex }}></span>
                    <span className="text-[10px] text-black">{c.label}</span>
                  </button>
                )
             })}
           </div>
           <button className="w-full text-center mt-6 text-[11px] text-black underline underline-offset-4 decoration-gray-400 hover:decoration-black transition-colors">
             View more
           </button>
        </div>

        {/* MATERIAL */}
        <div className="p-6 border-b border-black text-center">
           <p className="text-[11px] font-medium text-black uppercase tracking-widest mb-6">MATERIAL</p>
           <button className="w-full sm:w-1/2 p-2 border border-gray-200 text-[10px] text-black hover:border-black transition-colors">
             Recycled knit
           </button>
        </div>

        {/* LINE */}
        <div className="p-6 border-b border-black text-center">
           <p className="text-[11px] font-medium text-black uppercase tracking-widest mb-6">LINE</p>
           <div className="grid grid-cols-2 gap-2">
             {MOCK_LINES.map(line => (
                <button key={line} className="p-2 border border-gray-200 text-[10px] text-black hover:border-black transition-colors">
                  {line}
                </button>
             ))}
           </div>
           <button className="w-full text-center mt-6 text-[11px] text-black underline underline-offset-4 decoration-gray-400 hover:decoration-black transition-colors">
             View more
           </button>
        </div>

        {/* SIZE */}
        <div className="p-6 border-b border-black text-center mb-6">
           <p className="text-[11px] font-medium text-black uppercase tracking-widest mb-6">SIZE</p>
           <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
             {SIZES.map(size => {
                const currentSizes = filters.sizes ? filters.sizes.split(',') : [];
                const active = currentSizes.includes(size);
                return (
                  <button
                    key={size}
                    onClick={() => {
                      const newSizes = active
                        ? currentSizes.filter((s) => s !== size)
                        : [...currentSizes, size];
                      setFilter('sizes', newSizes.join(','));
                    }}
                    className={`py-2 text-[10px] border transition-colors ${active ? 'border-black bg-black text-white' : 'border-gray-200 text-black hover:border-black'}`}
                  >
                    {size}
                  </button>
                )
             })}
           </div>
        </div>

      </div>

      {/* Sticky Footer */}
      <div className="p-4 border-t border-black bg-white flex items-center gap-4">
        <button
          onClick={clearFilters}
          className="flex-1 py-3 text-[11px] font-bold text-black uppercase tracking-widest border border-black hover:bg-gray-50 transition-colors"
        >
          CLEAR
        </button>
        <button
          onClick={onClose}
          className="flex-1 py-3 text-[11px] font-bold text-white uppercase tracking-widest bg-black border border-black hover:bg-black/90 transition-colors"
        >
          APPLY
        </button>
      </div>
    </>
  );
};

export default FilterSidebar;
