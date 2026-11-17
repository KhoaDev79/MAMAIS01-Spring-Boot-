/**
 * Thanh cuối cùng của website (dưới footer / dưới khối THE NEW ở trang chủ): VIETNAM bên trái; ngôn ngữ + bản quyền
 * bên phải. Chỉ là chữ hiển thị — dự án chưa có đa ngôn ngữ nên TIẾNG VIỆT / ENGLISH không bấm được.
 */
const ITEM = 'text-[11px] sm:text-[12px] lg:text-[13px] uppercase tracking-[0.04em] whitespace-nowrap';
const INK = `${ITEM} text-[#111]`;
const MUTED = `${ITEM} text-[#8A8A8A]`;

export default function BottomBar() {
  return (
    <div className="bg-white px-4 sm:px-8 lg:px-14 py-5 sm:py-0 sm:h-[88px] flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-3">
      <span className={INK}>Vietnam</span>
      <div className="flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-2">
        <span className={INK} aria-current="true">Tiếng Việt</span>
        <span aria-hidden className={MUTED}>|</span>
        <span className={MUTED}>English</span>
        <span className={`${INK} sm:ml-4`}>© All rights reserved</span>
      </div>
    </div>
  );
}
