"use client";
const SORT_OPTIONS_MOCK = [
  { label: 'Latest Arrivals', value: 'createdAt-desc' },
  { label: 'Ascending Price', value: 'price-asc' },
  { label: 'Descending Price', value: 'price-desc' },
];

const SortSidebar = ({ sortValue, onSortChange, onClose }) => {
  // sortValue is `${sortField}-${sortOrder}`

  const handleApply = () => {
    onClose();
  };

  const handleClear = () => {
    onSortChange('createdAt-desc');
    onClose();
  };

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-black">
        <div className="flex-1"></div>
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-black">SORT BY</h3>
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
      <div className="flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-2 gap-2">
          {SORT_OPTIONS_MOCK.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onSortChange(opt.value)}
              className={`py-3 px-2 text-center text-[10px] border transition-colors ${
                sortValue === opt.value
                  ? 'border-black font-bold text-black'
                  : 'border-gray-200 text-black hover:border-black'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sticky Footer */}
      <div className="p-4 border-t border-black bg-white flex items-center gap-4">
        <button
          onClick={handleClear}
          className="flex-1 py-3 text-[11px] font-bold text-black uppercase tracking-widest border border-black hover:bg-gray-50 transition-colors"
        >
          CLEAR
        </button>
        <button
          onClick={handleApply}
          className="flex-1 py-3 text-[11px] font-bold text-white uppercase tracking-widest bg-black border border-black hover:bg-black/90 transition-colors"
        >
          APPLY
        </button>
      </div>
    </>
  );
};

export default SortSidebar;
