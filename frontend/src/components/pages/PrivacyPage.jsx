"use client";
import Link from 'next/link';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';
import { useT } from '@/i18n/LanguageProvider';
import LogoHomeLink from '@/components/layout/LogoHomeLink';
import { H2, P, UL } from '@/components/privacy/parts';
import PrivacyEn, { SECTIONS_EN } from '@/components/privacy/PrivacyEn';

const UPDATED = '16/11/2026';

/** Mục lục: id → tiêu đề. */
const SECTIONS = [
  ['pham-vi', 'Phạm vi áp dụng'],
  ['du-lieu', 'Dữ liệu chúng tôi thu thập'],
  ['muc-dich', 'Mục đích sử dụng'],
  ['cookie', 'Cookie và phân tích hành vi'],
  ['chatbot', 'Trợ lý mua sắm AI (chatbot)'],
  ['chia-se', 'Chia sẻ dữ liệu với bên thứ ba'],
  ['luu-tru', 'Lưu trữ và thời gian lưu'],
  ['bao-mat', 'Bảo mật dữ liệu'],
  ['quyen', 'Quyền của bạn'],
  ['tre-em', 'Trẻ em'],
  ['thay-doi', 'Thay đổi chính sách'],
  ['lien-he', 'Liên hệ'],
];

/**
 * Chính sách bảo mật và quyền riêng tư. Nội dung mô tả đúng cách website đang xử lý dữ liệu (xem code: users / orders ở
 * PostgreSQL, tracking_events có TTL 180 ngày, mật khẩu băm BCrypt, mã đăng nhập băm, chatbot không lưu nội dung tin nhắn).
 * Sửa hệ thống thì sửa cả trang này.
 */
export default function PrivacyPage() {
  const { t, lang } = useT();
  const en = lang === 'en';
  return (
    // trang không có thanh menu / footer (SiteChrome) → logo nhỏ ở góc để về trang chủ
    <div className="min-h-screen bg-white pb-24">
      <LogoHomeLink className="mx-auto max-w-[1100px] px-6 sm:px-10 mb-12 sm:mb-16" />
      <div className="mx-auto max-w-[1100px] px-6 sm:px-10 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        {/* Mục lục (máy tính) */}
        <nav aria-label={t('privacy.toc')} className="hidden lg:block">
          <div className="sticky top-10">
            <p className="text-[11px] uppercase tracking-[0.06em] text-[#8A8A8A] mb-4">{t('privacy.toc')}</p>
            <ol className="space-y-2.5">
              {(en ? SECTIONS_EN : SECTIONS).map(([id, title]) => (
                <li key={id}>
                  <a href={`#${id}`} className="text-[12px] sm:text-[13px] text-[#5A5A5A] hover:text-[#111] transition-colors">{title}</a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <article className="max-w-[680px]">
          <h1 className="text-[15px] sm:text-[26px] uppercase tracking-[0.01em] text-[#111]">{t('privacy.title')}</h1>
          <p className="mt-3 text-[12px] sm:text-[13px] text-[#8A8A8A]">{t('privacy.updated', { d: UPDATED })}</p>

          {en ? <PrivacyEn /> : (<>

          <p className="mt-8 text-[12px] sm:text-[14px] leading-[1.75] text-[#3A3A3A]">
            MAMAÉ Atelier tôn trọng quyền riêng tư của bạn. Trang này giải thích chúng tôi thu thập dữ liệu cá nhân nào, dùng để
            làm gì, lưu ở đâu, chia sẻ với ai và bạn có những quyền gì đối với dữ liệu của mình, phù hợp với Nghị định
            13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân.
          </p>

          <H2 id="pham-vi">1. Phạm vi áp dụng</H2>
          <P>
            Chính sách áp dụng cho website MAMAÉ Atelier, gồm cửa hàng trực tuyến, tài khoản khách hàng, đặt hàng, tra cứu đơn
            và trợ lý mua sắm AI. Khi sử dụng website, bạn đồng ý với cách xử lý dữ liệu được mô tả tại đây.
          </P>

          <H2 id="du-lieu">2. Dữ liệu chúng tôi thu thập</H2>
          <P>Chúng tôi chỉ thu thập dữ liệu cần thiết cho việc bán hàng và chăm sóc khách hàng:</P>
          <UL>
            <li><b className="font-medium text-[#111]">Thông tin tài khoản:</b> họ tên, email, ảnh đại diện (nếu đăng nhập bằng Google), số điện thoại, ngày sinh và giới tính nếu bạn tự điền.</li>
            <li><b className="font-medium text-[#111]">Thông tin giao hàng:</b> tên người nhận, số điện thoại, địa chỉ (tỉnh / thành, phường / xã, số nhà) và ghi chú đơn hàng.</li>
            <li><b className="font-medium text-[#111]">Thông tin đơn hàng:</b> sản phẩm, size, số lượng, giá, mã giảm giá, phương thức thanh toán, trạng thái đơn và lịch sử mua hàng (dùng để tính hạng thành viên).</li>
            <li><b className="font-medium text-[#111]">Thông tin đăng nhập:</b> mật khẩu (chỉ lưu dạng mã hóa một chiều) hoặc mã xác nhận 6 số gửi qua email (cũng chỉ lưu dạng mã hóa).</li>
            <li><b className="font-medium text-[#111]">Dữ liệu hành vi (chỉ khi bạn đồng ý cookie phân tích):</b> trang đã xem, sản phẩm đã xem, từ khóa tìm kiếm, thao tác thêm vào giỏ và đặt hàng. Xem mục 4.</li>
          </UL>
          <P>Chúng tôi <b className="font-medium text-[#111]">không thu thập</b> số thẻ ngân hàng và không lưu nội dung tin nhắn bạn trao đổi với trợ lý AI.</P>

          <H2 id="muc-dich">3. Mục đích sử dụng</H2>
          <UL>
            <li>Xử lý, giao hàng và liên hệ xác nhận đơn hàng; gửi email xác nhận và cập nhật trạng thái đơn.</li>
            <li>Tạo và bảo vệ tài khoản: đăng nhập, gửi mã xác nhận, đặt lại mật khẩu, thông báo khi mật khẩu thay đổi.</li>
            <li>Tính hạng thành viên và chiết khấu dựa trên tổng chi tiêu.</li>
            <li>Trả lời câu hỏi qua trợ lý AI và nhân viên chăm sóc khách hàng.</li>
            <li>Cải thiện website: đo lượt xem, sản phẩm được quan tâm, hiệu quả tìm kiếm và trợ lý AI (chỉ khi bạn đồng ý).</li>
            <li>Chống gian lận và lạm dụng: giới hạn số lần đăng nhập sai, số tin nhắn, số lần gửi mã.</li>
          </UL>
          <P>Chúng tôi không bán dữ liệu cá nhân của bạn cho bất kỳ ai.</P>

          <H2 id="cookie">4. Cookie và phân tích hành vi</H2>
          <P>Website dùng hai nhóm lưu trữ trên trình duyệt:</P>
          <UL>
            <li><b className="font-medium text-[#111]">Cần thiết (luôn bật):</b> giữ phiên đăng nhập, giỏ hàng và lựa chọn cookie của bạn. Thiếu nhóm này website không hoạt động đúng.</li>
            <li><b className="font-medium text-[#111]">Phân tích (chỉ khi bạn đồng ý):</b> một mã ẩn danh ngẫu nhiên cho trình duyệt và mã phiên truy cập (hết hạn sau 30 phút không hoạt động), dùng để thống kê hành vi mua sắm. Dữ liệu này không chứa địa chỉ IP, nội dung tin nhắn hay thông tin giao hàng, và được tự động xóa sau 180 ngày.</li>
          </UL>
          <P>
            Bạn có thể đổi hoặc rút lại lựa chọn bất cứ lúc nào tại{' '}
            <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))}
              className="underline underline-offset-4 text-[#111] hover:text-[#5A5A5A]">Cài đặt cookie</button>. Khi bạn từ chối, mã ẩn danh trên trình duyệt bị xóa và không có dữ liệu phân tích nào được gửi đi.
          </P>

          <H2 id="chatbot">5. Trợ lý mua sắm AI (chatbot)</H2>
          <UL>
            <li>Tin nhắn bạn gửi được chuyển tới dịch vụ AI Google Gemini để tạo câu trả lời, kèm giỏ hàng hiện tại để tư vấn chính xác.</li>
            <li>MAMAÉ Atelier không lưu nội dung cuộc trò chuyện. Chúng tôi chỉ ghi số liệu vận hành như thời gian trả lời và công cụ được dùng.</li>
            <li>Khi bạn đã đăng nhập, trợ lý chỉ xem được đơn hàng và hạng thành viên của chính bạn. Khách chưa đăng nhập phải cung cấp cả mã đơn và số điện thoại để tra cứu đơn.</li>
            <li>Vui lòng không gửi mật khẩu, số thẻ hay thông tin nhạy cảm trong khung chat.</li>
          </UL>

          <H2 id="chia-se">6. Chia sẻ dữ liệu với bên thứ ba</H2>
          <P>Chúng tôi chỉ chia sẻ dữ liệu ở mức cần thiết với các đối tác kỹ thuật sau:</P>
          <UL>
            <li><b className="font-medium text-[#111]">Google:</b> đăng nhập bằng Google, gửi email (Gmail) và trợ lý AI (Gemini).</li>
            <li><b className="font-medium text-[#111]">MongoDB Atlas:</b> lưu nội dung sản phẩm, dữ liệu phân tích và chỉ mục tìm kiếm.</li>
            <li><b className="font-medium text-[#111]">Cloudinary:</b> lưu và hiển thị hình ảnh sản phẩm.</li>
            <li><b className="font-medium text-[#111]">Đơn vị vận chuyển:</b> tên, số điện thoại và địa chỉ người nhận khi giao hàng.</li>
            <li><b className="font-medium text-[#111]">Cơ quan nhà nước có thẩm quyền:</b> khi pháp luật yêu cầu.</li>
          </UL>
          <P>Một số đối tác có thể lưu dữ liệu trên máy chủ ở ngoài Việt Nam theo chính sách bảo mật của họ.</P>

          <H2 id="luu-tru">7. Lưu trữ và thời gian lưu</H2>
          <UL>
            <li>Tài khoản và địa chỉ: trong suốt thời gian tài khoản còn hoạt động.</li>
            <li>Đơn hàng: theo thời hạn lưu chứng từ kế toán và giải quyết khiếu nại.</li>
            <li>Dữ liệu phân tích hành vi: tự động xóa sau 180 ngày.</li>
            <li>Mã xác nhận qua email: hết hiệu lực sau 10 phút và bị xóa sau khi dùng.</li>
          </UL>

          <H2 id="bao-mat">8. Bảo mật dữ liệu</H2>
          <UL>
            <li>Mật khẩu và mã xác nhận chỉ được lưu dưới dạng mã hóa một chiều (BCrypt); nhân viên MAMAÉ Atelier không thể xem.</li>
            <li>Mã xác nhận chỉ dùng một lần, nhập sai 5 lần thì bị hủy; đăng nhập sai nhiều lần thì tài khoản tạm khóa đăng nhập.</li>
            <li>Đổi mật khẩu thì mọi thiết bị khác đang đăng nhập sẽ bị đăng xuất.</li>
            <li>Chỉ quản trị viên được phân quyền mới truy cập dữ liệu khách hàng.</li>
          </UL>
          <P>Không hệ thống nào an toàn tuyệt đối. Nếu phát hiện sự cố ảnh hưởng tới dữ liệu của bạn, chúng tôi sẽ thông báo theo quy định.</P>

          <H2 id="quyen">9. Quyền của bạn</H2>
          <P>Theo Nghị định 13/2023/NĐ-CP, bạn có quyền:</P>
          <UL>
            <li>Được biết và đồng ý về việc xử lý dữ liệu; rút lại sự đồng ý (ví dụ tắt cookie phân tích).</li>
            <li>Xem và chỉnh sửa thông tin của mình tại <Link href="/account" className="underline underline-offset-4 text-[#111]">Tài khoản</Link>.</li>
            <li>Yêu cầu cung cấp bản sao, hạn chế xử lý hoặc xóa dữ liệu cá nhân.</li>
            <li>Khiếu nại, tố cáo khi quyền lợi bị xâm phạm.</li>
          </UL>
          <P>Để thực hiện các quyền này, hãy liên hệ chúng tôi theo mục 12. Chúng tôi sẽ phản hồi trong thời hạn pháp luật quy định.</P>

          <H2 id="tre-em">10. Trẻ em</H2>
          <P>Website không dành cho trẻ em dưới 16 tuổi. Nếu bạn là cha mẹ và biết con mình đã cung cấp dữ liệu, vui lòng liên hệ để chúng tôi xóa.</P>

          <H2 id="thay-doi">11. Thay đổi chính sách</H2>
          <P>Chúng tôi có thể cập nhật chính sách này khi thay đổi cách xử lý dữ liệu. Ngày cập nhật được ghi ở đầu trang.</P>

          <H2 id="lien-he">12. Liên hệ</H2>
          <UL>
            <li>Email: contact@mamae.com</li>
            <li>Hotline: +84 387 466 222</li>
            <li>Hoặc trang <Link href="/contact" className="underline underline-offset-4 text-[#111]">Liên hệ</Link>.</li>
          </UL>
          </>)}
        </article>
      </div>
    </div>
  );
}
