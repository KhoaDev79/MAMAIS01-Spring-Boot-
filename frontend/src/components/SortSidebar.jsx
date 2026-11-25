"use client";
import { SORT_OPTIONS, AVAILABILITY } from '@/utils/constants';
import { useT } from '@/i18n/LanguageProvider';

const SortSidebar = ({ sortValue, onSortChange, filters = {}, setFilter = () => {}, onClose }) => {
  const { t } = useT();
  // sortValue is `${sortField}-${sortOrder}`

  const handleApply = () => {
    onClose();
  };

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-black">
        <div className="flex-1"></div>
        <h3 className="text-[11px] font-semibold sm:font-bold uppercase tracking-normal text-black">{t('shop.sortPanel.title')}</h3>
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
      <div className="flex-1 overflow-y-auto p-5 sm:p-6">
        {/* Availability Filter */}
        <div className="mb-6 sm:mb-8">
          <p className="text-[11px] font-medium text-black uppercase tracking-normal mb-4 sm:mb-6 text-center">{t('shop.sortPanel.availability')}</p>
          <div className="flex gap-2 justify-center">
            {AVAILABILITY.map(avail => {
              const currentAvail = filters.availability ? filters.availability.split(',') : [];
              const active = currentAvail.includes(avail.value);
              return (
                <button
                  key={avail.value}
                  onClick={() => {
                    const newAvail = active
                      ? currentAvail.filter((a) => a !== avail.value)
                      : [...currentAvail, avail.value];
                    setFilter('availability', newAvail.join(','));
                  }}
                  className={`flex-1 py-2.5 sm:py-3 text-[10px] font-medium sm:font-bold uppercase tracking-normal border transition-all duration-300 ${
                    active ? 'border-black bg-black text-white shadow-md' : 'border-gray-200 text-black hover:border-black'
                  }`}
                >
                  {t(`shop.availability.${avail.value}`)}
                </button>
              )
            })}
          </div>
        </div>

        <div className="w-full h-px bg-gray-200 mb-6 sm:mb-8" />

        <p className="text-[11px] font-medium text-black uppercase tracking-normal mb-4 sm:mb-6 text-center">{t('shop.sortPanel.options')}</p>
        <div className="flex flex-col gap-2 sm:gap-3">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onSortChange(opt.value)}
              className={`flex items-center justify-between px-4 py-3 sm:p-4 border transition-all duration-300 ${
                sortValue === opt.value
                  ? 'border-black bg-black text-white shadow-md'
                  : 'border-gray-200 text-black hover:border-black hover:bg-gray-50'
              }`}
            >
              <span className="text-[10px] sm:text-xs uppercase font-medium tracking-normal">{t(`shop.sort.${opt.value}`)}</span>
              {sortValue === opt.value && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Sticky Footer */}
      <div className="p-4 border-t border-black bg-white flex items-center gap-4">
        <button
          onClick={() => { onSortChange('createdAt-desc', { availability: '' }); onClose(); }}
          className="flex-1 py-3 text-[10px] sm:text-[11px] font-semibold sm:font-bold text-black uppercase tracking-normal border border-black hover:bg-gray-50 transition-colors"
        >
          {t('shop.filter.clear')}
        </button>
        <button
          onClick={handleApply}
          className="flex-1 py-3 text-[10px] sm:text-[11px] font-semibold sm:font-bold text-white uppercase tracking-normal bg-black border border-black hover:bg-black/90 transition-colors"
        >
          {t('shop.filter.apply')}
        </button>
      </div>
    </>
  );
};

export default SortSidebar;
