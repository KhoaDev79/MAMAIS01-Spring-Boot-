"use client";
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { setConsent } from '@/lib/tracking/tracker';

/** Mở hộp "Cài đặt cookie" từ bất kỳ đâu (vd link ở footer): `window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))`. */
export const OPEN_COOKIE_SETTINGS = 'mm-open-cookie-settings';


/**
 * Các mục trong "Trung tâm tùy chọn quyền riêng tư" — chỉ liệt kê đúng những gì website THỰC SỰ lưu
 * (không bày mục quảng cáo vì shop không dùng). `toggle: true` = khách bật / tắt được.
 */
const TABS = [
  {
    key: 'privacy',
    title: 'Quyền riêng tư của bạn',
    body: [
      'Khi bạn truy cập một website, website có thể lưu hoặc đọc thông tin trên trình duyệt của bạn, chủ yếu dưới dạng cookie. Thông tin này có thể là về bạn, lựa chọn của bạn hoặc thiết bị của bạn, và chủ yếu dùng để website hoạt động đúng như bạn mong muốn.',
      'Thông tin này thường không trực tiếp nhận diện bạn, nhưng giúp trải nghiệm phù hợp với bạn hơn. Vì tôn trọng quyền riêng tư của bạn, bạn có thể chọn không cho phép một số loại cookie. Bấm vào từng mục bên cạnh để xem chi tiết và thay đổi cài đặt. Chặn một số loại cookie có thể ảnh hưởng tới trải nghiệm trên website.',
    ],
    more: 'policy',
  },
  {
    key: 'necessary',
    title: 'Cookie cần thiết',
    status: 'Luôn bật',
    body: ['Các cookie này cần để website hoạt động và không thể tắt. Chúng chỉ được đặt khi bạn thực hiện thao tác như đăng nhập, thêm vào giỏ hàng hay đặt hàng.'],
    items: ['Giữ trạng thái đăng nhập', 'Giỏ hàng và mã giảm giá đang áp dụng', 'Chế độ mua hàng không cần tài khoản', 'Ghi nhớ lựa chọn cookie của bạn'],
  },
  {
    key: 'functional',
    title: 'Cookie chức năng',
    status: 'Luôn bật',
    body: ['Giúp các tiện ích trên website thuận tiện hơn. Dữ liệu chỉ lưu trên trình duyệt của bạn, không gửi về máy chủ của MAMAIS01.'],
    items: ['Lịch sử trò chuyện với trợ lý ảo (tự xóa sau 24 giờ)', 'Danh sách sản phẩm đã xem gần đây', 'Ghi nhớ đã xem lời chào'],
  },
  {
    key: 'analytics',
    title: 'Cookie phân tích hiệu suất',
    toggle: true,
    body: ['Giúp MAMAIS01 hiểu khách hàng dùng website thế nào để cải thiện sản phẩm và gợi ý phù hợp hơn. Dữ liệu được ghi nhận ẩn danh. Nếu bạn tắt, chúng tôi xóa mã định danh ẩn danh trên trình duyệt và ngừng ghi nhận.'],
    items: ['Trang đã xem, sản phẩm đã xem', 'Thêm / bỏ sản phẩm khỏi giỏ, bắt đầu thanh toán, đặt hàng', 'Số lần mở và gửi tin cho trợ lý ảo (không ghi nội dung)'],
  },
  {
    key: 'policy',
    title: 'Chính sách cookie',
    body: [
      'MAMAIS01 chỉ dùng cookie cho đúng các mục đích nêu ở các mục bên cạnh. Cookie phân tích chỉ hoạt động khi bạn đồng ý và dữ liệu được ghi nhận ẩn danh.',
      'Bạn có thể thay đổi lựa chọn hoặc rút lại sự đồng ý bất cứ lúc nào qua mục “Cookie” ở cuối trang. Khi bạn từ chối, chúng tôi xóa mã định danh ẩn danh trên trình duyệt và ngừng ghi nhận; giỏ hàng và đăng nhập vẫn hoạt động bình thường.',
      'Việc xử lý dữ liệu tuân theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân: chỉ thu thập khi có sự đồng ý và đúng mục đích đã nêu. Mọi thắc mắc vui lòng liên hệ MAMAIS01 qua trang Contact.',
    ],
    itemsTitle: 'Chúng tôi KHÔNG thu thập',
    items: [
      'Nội dung tin nhắn với trợ lý ảo hay nhân viên',
      'Thông tin giao hàng, mật khẩu, thông tin thanh toán trong dữ liệu phân tích',
      'Chúng tôi không bán dữ liệu và không chia sẻ cho bên thứ ba để quảng cáo',
    ],
  },
];

function Toggle({ checked, disabled, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-[#111]' : 'bg-[#D4D4D4]'} disabled:opacity-60 disabled:cursor-not-allowed`}
    >
      <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  );
}

/**
 * Trung tâm tùy chọn quyền riêng tư (theo mẫu Balenciaga): cột trái là danh sách mục, cột phải là nội dung mục đang chọn;
 * chân hộp có 3 nút: Xác nhận lựa chọn · Chỉ dùng cookie cần thiết · Cho phép tất cả.
 * Điện thoại: danh sách mục thành hàng cuộn ngang phía trên.
 */
function SettingsDialog({ initialAnalytics, initialTab = 'privacy', onClose }) {
  const [analytics, setAnalytics] = useState(initialAnalytics);
  const [active, setActive] = useState(initialTab);
  const tab = TABS.find((t) => t.key === active);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const save = (value) => { setConsent(value ? 'granted' : 'denied'); onClose(); };
  const footerBtn = 'h-11 sm:h-12 px-4 sm:px-6 rounded-[5px] border border-[#111] text-[11px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] bg-white hover:bg-[#111] hover:text-white transition-colors';

  return (
    <div className="fixed inset-0 z-[10002] flex items-center justify-center sm:p-6">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="cookie-settings-title"
        className="relative w-full h-full sm:h-[min(820px,92vh)] sm:max-w-[1000px] flex flex-col bg-white text-[#111]">
        {/* Tiêu đề */}
        <div className="relative flex items-center justify-center h-16 sm:h-[72px] px-12 border-b border-[#111]">
          <h2 id="cookie-settings-title" className="text-[15px] sm:text-lg text-center">Trung tâm tùy chọn quyền riêng tư</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="absolute right-4 sm:right-6 p-1 text-[#444] hover:text-[#111]">
            <X size={24} strokeWidth={2} />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col sm:grid sm:grid-cols-[42%_58%]">
          {/* Danh sách mục */}
          <nav aria-label="Loại cookie" className="shrink-0 flex sm:block overflow-x-auto no-scrollbar border-b sm:border-b-0 sm:border-r border-[#111]">
            {TABS.map((t) => {
              const on = t.key === active;
              return (
                <button key={t.key} type="button" onClick={() => setActive(t.key)} aria-current={on ? 'true' : undefined}
                  className={`relative shrink-0 sm:w-full text-left whitespace-nowrap sm:whitespace-normal px-5 sm:px-10 h-12 sm:h-[80px] text-[13px] sm:text-[15px] border-r sm:border-r-0 sm:border-b border-[#111] transition-colors ${
                    on ? 'bg-white' : 'bg-white hover:bg-[#F5F5F5]'
                  }`}>
                  {on && <span className="absolute left-0 bottom-0 sm:bottom-auto sm:top-1 sm:left-1 h-[3px] w-full sm:h-[calc(100%-8px)] sm:w-[22px] bg-[#111]" />}
                  {on && <span className="hidden sm:block absolute inset-1 border border-[#111] pointer-events-none" />}
                  <span className="relative">{t.title}</span>
                </button>
              );
            })}
          </nav>

          {/* Nội dung mục đang chọn */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-11 py-6 sm:py-12">
            <div className="flex items-start justify-between gap-6">
              <h3 className="text-base sm:text-[17px]">{tab.title}</h3>
              {tab.status && <span className="shrink-0 text-[13px] sm:text-sm font-medium text-[#111]">{tab.status}</span>}
              {tab.toggle && <Toggle label={tab.title} checked={analytics} onChange={setAnalytics} />}
            </div>
            <div className="mt-5 sm:mt-7 space-y-4 text-[14px] sm:text-[16px] leading-[1.6] text-[#111]">
              {tab.body.map((p) => <p key={p}>{p}</p>)}
            </div>
            {tab.items && (
              <>
                {tab.itemsTitle && <p className="mt-6 text-[14px] sm:text-[16px] font-medium">{tab.itemsTitle}</p>}
                <ul className={`${tab.itemsTitle ? 'mt-3' : 'mt-5'} space-y-2 text-[13px] sm:text-[15px] text-[#444] list-disc pl-5`}>
                  {tab.items.map((it) => <li key={it}>{it}</li>)}
                </ul>
              </>
            )}
            {tab.more && (
              <button type="button" onClick={() => setActive(tab.more)}
                className="mt-6 text-[15px] sm:text-[16px] underline underline-offset-4 hover:text-[#6B6B6B]">
                Thêm thông tin
              </button>
            )}
          </div>
        </div>

        {/* Chân hộp */}
        <div className="border-t border-[#111] px-4 sm:px-8 py-4 sm:py-6 flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 sm:gap-5">
          <button type="button" onClick={() => save(analytics)} className={`${footerBtn} sm:min-w-[260px]`}>Xác nhận lựa chọn</button>
          <div className="hidden sm:block flex-1" />
          <button type="button" onClick={() => save(false)} className={footerBtn}>Chỉ dùng cookie cần thiết</button>
          <button type="button" onClick={() => save(true)} className={`${footerBtn} sm:min-w-[170px]`}>Cho phép tất cả</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Banner cookie theo kiểu các thương hiệu thời trang lớn (chủ shop chọn mẫu Balenciaga): dải trắng toàn chiều ngang ở
 * đáy màn hình, chữ "Cài đặt cookie" + nút đen "Chấp nhận tất cả". Từ chối nằm trong hộp cài đặt (tắt phân tích → Lưu).
 * `showBanner`: khách chưa chọn. Hộp cài đặt mở được cả khi đã chọn (từ link ở footer).
 */
export default function CookieConsent({ showBanner, consent }) {
  const [settingsOpen, setSettingsOpen] = useState(false); // false | tên mục cần mở

  useEffect(() => {
    const open = () => setSettingsOpen('privacy');
    window.addEventListener(OPEN_COOKIE_SETTINGS, open);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS, open);
  }, []);

  return (
    <>
      {showBanner && !settingsOpen && (
        <div role="region" aria-label="Thông báo cookie"
          className="fixed inset-x-0 bottom-0 z-[10001] bg-white text-[#111] shadow-[0_-4px_24px_rgba(0,0,0,0.08)]">
          <div className="px-4 sm:px-5 pt-5 pb-4 sm:pb-5">
            <div className="max-w-[1180px] space-y-2.5 sm:space-y-3 text-[13px] sm:text-sm leading-[1.6] max-h-[45vh] overflow-y-auto">
              <p>
                Ngoài các cookie cần thiết để website hoạt động (đăng nhập, giỏ hàng, thanh toán), MAMAIS01 sử dụng cookie phân tích
                để ghi nhận ẩn danh trang bạn xem và sản phẩm bạn quan tâm, nhằm đo lường hiệu quả website, hiểu rõ hơn sở thích của bạn
                và gợi ý sản phẩm phù hợp. Chúng tôi không thu thập nội dung tin nhắn, thông tin giao hàng hay thanh toán.
              </p>
              <p className="hidden sm:block">
                Bạn có thể chọn “Chấp nhận tất cả” để đồng ý hoặc “Cài đặt cookie” để tùy chỉnh lựa chọn. Bạn có thể thay đổi lựa chọn,
                đặc biệt là rút lại sự đồng ý, trên website của chúng tôi bất cứ lúc nào.
              </p>
              <p>
                Để biết thêm về các công nghệ này và cách chúng được sử dụng trên website, vui lòng xem{' '}
                <button type="button" onClick={() => setSettingsOpen('policy')} className="underline underline-offset-2 hover:text-[#6B6B6B]">
                  Chính sách cookie
                </button>.
              </p>
            </div>
            <div className="mt-5 flex items-center justify-end gap-6 sm:gap-8">
              <button type="button" onClick={() => setSettingsOpen('privacy')}
                className="text-[13px] sm:text-sm uppercase tracking-[0.02em] hover:text-[#6B6B6B] transition-colors">
                Cài đặt cookie
              </button>
              <button type="button" onClick={() => setConsent('granted')}
                className="h-11 sm:h-12 px-5 sm:px-7 rounded-[5px] bg-[#111] text-white text-[13px] sm:text-sm uppercase tracking-[0.02em] hover:bg-[#333] transition-colors">
                Chấp nhận tất cả
              </button>
            </div>
          </div>
        </div>
      )}
      {settingsOpen && (
        <SettingsDialog initialAnalytics={consent === 'granted'} initialTab={settingsOpen} onClose={() => setSettingsOpen(false)} />
      )}
    </>
  );
}
