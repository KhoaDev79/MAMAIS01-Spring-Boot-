/**
 * Kiểu nền chung cho menu lớn (SHOP, COLLECTIONS) trên máy tính.
 * glass: thanh menu đang nằm trên ảnh / video đầu trang → nền mờ trong suốt, chữ trắng;
 * ngược lại (nền trắng) → nền trắng chữ đen.
 */
export const menuTone = (glass) => (glass
  ? { panel: 'bg-black/15 backdrop-blur-md', on: 'text-white', off: 'text-white/75 hover:text-white', muted: 'text-white/60 hover:text-white' }
  : { panel: 'bg-white border-b border-[#E5E5E5] shadow-2xl', on: 'text-[#111]', off: 'text-[#111] hover:text-[#6B6B6B]', muted: 'text-[#6B6B6B] hover:text-[#111]' });

/** Khung menu: phủ nửa trên màn hình, nằm sau chữ của thanh menu. */
export const menuPanelClass = (open, tone) =>
  `hidden lg:block absolute inset-x-0 top-0 z-0 h-[50vh] min-h-[400px] ${tone.panel} transition-opacity duration-300 ${
    open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
  }`;

/** Chiều cao ảnh trong menu = khung menu trừ lề trên / dưới (56 + 24). */
export const MENU_IMAGE_HEIGHT = 'calc(max(50vh, 400px) - 80px)';
