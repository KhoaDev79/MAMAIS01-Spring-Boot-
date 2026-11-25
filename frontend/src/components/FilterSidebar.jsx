"use client";
import { SIZES, CATEGORIES, GENDERS, AVAILABILITY } from '@/utils/constants';
import { useT } from '@/i18n/LanguageProvider';

const FilterSidebar = ({ filters, setFilter, clearFilters, onClose }) => {
  const { t } = useT();
  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-black">
        <div className="flex-1"></div>
        <h3 className="text-[11px] font-semibold sm:font-bold uppercase tracking-normal text-black">{t('shop.filter.title')}</h3>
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
        <div className="px-5 py-6 sm:p-8 border-b border-black text-center">
           <p className="text-[11px] font-semibold sm:font-bold text-black uppercase tracking-normal mb-4 sm:mb-6">{t('shop.filter.gender')}</p>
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
                    className={`flex-1 py-2.5 sm:py-3 text-[10px] font-medium sm:font-bold uppercase tracking-normal border transition-all duration-300 ${
                      active ? 'border-black bg-black text-white shadow-md' : 'border-gray-200 text-black hover:border-black'
                    }`}
                  >
                    {t(`shop.genders.${g.value}`)}
                  </button>
                )
             })}
           </div>
        </div>

        {/* CATEGORY */}
        <div className="px-5 py-6 sm:p-8 border-b border-black text-center">
           <p className="text-[11px] font-semibold sm:font-bold text-black uppercase tracking-normal mb-4 sm:mb-6">{t('shop.filter.category')}</p>
           <div className="grid grid-cols-2 gap-2 sm:gap-3 text-left">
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
                    className={`flex items-center gap-3 px-3 py-2.5 sm:p-3 border transition-all duration-300 ${
                      active ? 'border-black bg-black text-white shadow-sm' : 'border-gray-200 text-black hover:border-black'
                    }`}
                  >
                    <span className="text-[10px] uppercase font-medium sm:font-semibold tracking-normal">{t(`shop.productCategories.${cat.value}`)}</span>
                  </button>
                )
             })}
           </div>
        </div>

        {/* SIZE */}
        <div className="px-5 py-6 sm:p-8 border-b border-black text-center mb-6">
           <p className="text-[11px] font-semibold sm:font-bold text-black uppercase tracking-normal mb-4 sm:mb-6">{t('shop.filter.size')}</p>
           <div className="grid grid-cols-5 gap-2 sm:gap-3">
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
                    className={`py-2.5 sm:py-3 text-[10px] font-medium sm:font-bold border transition-all duration-300 ${
                      active ? 'border-black bg-black text-white shadow-md' : 'border-gray-200 text-black hover:border-black'
                    }`}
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
          onClick={() => {
            clearFilters();
            onClose();
          }}
          className="flex-1 py-3 text-[10px] sm:text-[11px] font-semibold sm:font-bold text-black uppercase tracking-normal border border-black hover:bg-gray-50 transition-colors"
        >
          {t('shop.filter.clear')}
        </button>
        <button
          onClick={onClose}
          className="flex-1 py-3 text-[10px] sm:text-[11px] font-semibold sm:font-bold text-white uppercase tracking-normal bg-black border border-black hover:bg-black/90 transition-colors"
        >
          {t('shop.filter.apply')}
        </button>
      </div>
    </>
  );
};

export default FilterSidebar;
