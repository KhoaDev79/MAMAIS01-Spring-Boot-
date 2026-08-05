"use client";
import { SIZES, CATEGORIES, GENDERS, CONDITIONS, AVAILABILITY } from '@/utils/constants';

const FilterSidebar = ({ filters, setFilter, clearFilters, onClose }) => {
  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-black">
        <div className="flex-1"></div>
        <h3 className="text-[11px] font-bold uppercase tracking-normal text-black">FILTER</h3>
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


        {/* GENDER */}
        <div className="p-8 border-b border-black text-center">
           <p className="text-[11px] font-bold text-black uppercase tracking-normal mb-6">GENDER</p>
           <div className="flex gap-2 justify-center">
             {GENDERS.map(g => {
                const currentGenders = filters.gender ? filters.gender.split(',') : [];
                const active = currentGenders.includes(g.value);
                return (
                  <button
                    key={g.value}
                    onClick={() => {
                      const newGenders = active
                        ? currentGenders.filter(val => val !== g.value)
                        : [...currentGenders, g.value];
                      setFilter('gender', newGenders.join(','));
                    }}
                    className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-normal border transition-all duration-300 ${
                      active ? 'border-black bg-black text-white shadow-md' : 'border-gray-200 text-black hover:border-black'
                    }`}
                  >
                    {g.label}
                  </button>
                )
             })}
           </div>
        </div>

        {/* CATEGORY */}
        <div className="p-8 border-b border-black text-center">
           <p className="text-[11px] font-bold text-black uppercase tracking-normal mb-6">CATEGORY</p>
           <div className="grid grid-cols-2 gap-3 text-left">
             {CATEGORIES.map(cat => {
                const currentCats = filters.category ? filters.category.split(',') : [];
                const active = currentCats.includes(cat.value);
                return (
                  <button
                    key={cat.value}
                    onClick={() => {
                      const newCats = active
                        ? currentCats.filter((c) => c !== cat.value)
                        : [...currentCats, cat.value];
                      setFilter('category', newCats.join(','));
                    }}
                    className={`flex items-center gap-3 p-3 border transition-all duration-300 ${
                      active ? 'border-black bg-black text-white shadow-sm' : 'border-gray-200 text-black hover:border-black'
                    }`}
                  >
                    <span className="text-[10px] uppercase font-semibold tracking-normal">{cat.label}</span>
                  </button>
                )
             })}
           </div>
        </div>

        {/* SIZE */}
        <div className="p-8 border-b border-black text-center mb-6">
           <p className="text-[11px] font-bold text-black uppercase tracking-normal mb-6">SIZE</p>
           <div className="grid grid-cols-5 gap-3">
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
                    className={`py-3 text-[10px] font-bold border transition-all duration-300 ${
                      active ? 'border-black bg-black text-white shadow-md' : 'border-gray-200 text-black hover:border-black'
                    }`}
                  >
                    {size}
                  </button>
                )
             })}
           </div>
        </div>

        {/* Condition Filter */}
        <div className="px-8 pb-8 border-b border-black">
          <h3 className="text-[11px] font-bold uppercase tracking-normal text-black mb-4">CONDITION</h3>
          <div className="space-y-3">
            {CONDITIONS.filter(c => c.value !== '').map((cond) => {
              const currentConds = filters.condition ? filters.condition.split(',') : [];
              const isActive = currentConds.includes(cond.value);
              return (
                <label key={cond.value} className="flex items-center gap-3 cursor-pointer group">
                  <div className={`w-4 h-4 border flex items-center justify-center transition-colors ${isActive ? 'bg-black border-black' : 'border-gray-300 group-hover:border-black'}`}>
                    {isActive && <span className="text-white text-[10px]">✓</span>}
                  </div>
                  <input
                    type="checkbox"
                    className="hidden"
                    checked={isActive}
                    onChange={() => {
                      const newConds = isActive
                        ? currentConds.filter((c) => c !== cond.value)
                        : [...currentConds, cond.value];
                      setFilter('condition', newConds.join(','));
                    }}
                  />
                  <span className={`text-[10px] font-bold uppercase tracking-normal ${isActive ? 'text-black' : 'text-gray-400 group-hover:text-black transition-colors'}`}>
                    {cond.label}
                  </span>
                </label>
              );
            })}
          </div>
      </div>
      </div>

      {/* Sticky Footer */}
      <div className="p-4 border-t border-black bg-white flex items-center gap-4">
        <button
          onClick={() => {
            clearFilters();
            onClose();
          }}
          className="flex-1 py-3 text-[11px] font-bold text-black uppercase tracking-normal border border-black hover:bg-gray-50 transition-colors"
        >
          CLEAR
        </button>
        <button
          onClick={onClose}
          className="flex-1 py-3 text-[11px] font-bold text-white uppercase tracking-normal bg-black border border-black hover:bg-black/90 transition-colors"
        >
          APPLY
        </button>
      </div>
    </>
  );
};

export default FilterSidebar;
