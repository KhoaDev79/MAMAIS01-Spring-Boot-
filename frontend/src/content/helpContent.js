/**
 * Nội dung trang Trợ giúp (/help). Nguồn: chính sách shop (backend/src/main/resources/chatbot/policies.md),
 * trang Quyền riêng tư và các chức năng đang có trên website. Sửa chữ ở đây, không cần đụng giao diện.
 *
 * HELP_TOPICS[id]:
 *  - title: tên chủ đề (chữ in hoa khi hiển thị) · keywords: từ khách hay gõ khi tìm (không dấu)
 *  - body: các đoạn trả lời; KHÔNG có body (và không có action) = shop chưa có thông tin → chủ đề chỉ là chữ, bấm không mở gì
 *  - links: [{ href, label }] link liên quan hiện dưới câu trả lời
 *  - map: true → hiện bản đồ Google ghim cửa hàng (bấm vào là mở chỉ đường)
 *  - action: 'cookie' (mở Cài đặt cookie) | 'chat' (mở trợ lý AI) — bấm là chạy luôn, không mở khung trả lời
 */
import { HELP_TOPICS_EN, HELP_GROUP_TITLES_EN } from './helpContent.en';

export const HELP_TOPICS = {
  /* ── Tài khoản ── */
  signIn: {
    keywords: 'login dang nhap tai khoan register google',
    title: 'Đăng ký và đăng nhập',
    body: [
      'Bạn có 3 cách đăng nhập: nhận mã 6 số qua email (không cần mật khẩu), đăng nhập bằng mật khẩu, hoặc tiếp tục với Google.',
      'Email chưa có tài khoản: nhập email → nhập mã 6 số gửi về email là tài khoản được tạo ngay, sau đó điền họ tên ở bước "Hoàn tất đăng ký" (hoặc để sau).',
    ],
    links: [{ href: '/auth', label: 'Đăng nhập hoặc đăng ký' }],
  },
  emailCode: {
    keywords: 'ma otp code email khong nhan duoc ma',
    title: 'Đăng nhập bằng mã email',
    body: [
      'Nhập email → bấm Tiếp tục → mở email và nhập mã 6 số. Mã có hiệu lực 10 phút và chỉ dùng được 1 lần.',
      'Chưa nhận được mã? Kiểm tra cả thư mục Spam / Quảng cáo. Bạn có thể gửi lại mã sau 60 giây, tối đa 5 lần mỗi giờ. Nhập sai 5 lần thì mã bị hủy, hãy gửi mã mới.',
    ],
    links: [{ href: '/auth', label: 'Đăng nhập' }],
  },
  forgotPassword: {
    keywords: 'mat khau password reset',
    title: 'Quên mật khẩu',
    body: [
      'Ở màn "Đăng nhập bằng mật khẩu", chọn "Quên mật khẩu?", nhập email để nhận mã 6 số, rồi nhập mã cùng mật khẩu mới — bạn được đăng nhập luôn.',
      'Bạn cũng có thể đăng nhập bằng mã email mà không cần mật khẩu.',
    ],
    links: [{ href: '/auth', label: 'Đến trang đăng nhập' }],
  },
  profile: {
    keywords: 'ho so dia chi doi mat khau thong tin ca nhan',
    title: 'Quản lý hồ sơ và địa chỉ',
    body: [
      'Sau khi đăng nhập, vào Tài khoản để sửa thông tin cá nhân, lưu địa chỉ nhận hàng cho lần mua sau và đổi mật khẩu.',
    ],
    links: [
      { href: '/account/profile', label: 'Thông tin tài khoản' },
      { href: '/account/addresses', label: 'Địa chỉ đã lưu' },
      { href: '/account/security', label: 'Đổi mật khẩu' },
    ],
  },
  membership: {
    keywords: 'hang thanh vien vip tich diem chiet khau',
    title: 'Khách hàng thân thiết',
    body: [
      'Tài khoản được xếp hạng theo tổng chi tiêu: tiền hàng (sau giảm giá, không tính phí ship) của các đơn đã giao thành công và đã thanh toán.',
      'Đạt hạng là được chiết khấu % trên tiền hàng cho mọi đơn sau đó, tự động, không cần nhập mã. Hạng cao hơn được chiết khấu nhiều hơn. Đơn hủy hoặc hoàn tiền không được tính.',
    ],
    links: [{ href: '/account/membership', label: 'Xem hạng của tôi' }],
  },

  /* ── Sản phẩm và size ── */
  availability: {
    keywords: 'het hang con hang sold out ton kho',
    title: 'Tình trạng còn hàng của sản phẩm',
    body: [
      'Ở trang sản phẩm, bạn chọn size còn hàng để thêm vào giỏ. Sản phẩm đã hết hàng hiển thị SOLD OUT khi rê chuột ở trang Shop.',
      'Trợ lý AI có thể kiểm tra giúp bạn sản phẩm nào còn hàng.',
    ],
    links: [{ href: '/shop', label: 'Đến trang Shop' }],
  },
  size: {
    keywords: 'size co bang size chieu cao can nang tu van',
    title: 'Size của tôi là gì?',
    body: [
      'Bảng size (nếu có) nằm trong phần DESCRIPTION của từng trang sản phẩm.',
      'Bạn chưa chắc? Hãy nhắn chiều cao, cân nặng cho trợ lý AI để được tư vấn size.',
    ],
  },
  material: {
    keywords: 'chat lieu vai giat ui bao quan cotton',
    title: 'Chất liệu và cách bảo quản',
    body: [
      'Chất liệu cụ thể của từng sản phẩm được ghi trong phần MÔ TẢ ở trang sản phẩm.',
      'Giặt nước lạnh hoặc dưới 30°C, lộn trái khi giặt, không dùng chất tẩy. Phơi trong bóng râm, không sấy nhiệt cao; ủi mặt trái và tránh ủi lên hình in.',
    ],
  },
  warranty: {
    keywords: 'bao hanh loi duong may bung chi khoa keo',
    title: 'Chế độ bảo hành sản phẩm',
    body: [
      'MAMAÉ Atelier bảo hành lỗi đường may, bung chỉ, hỏng khóa kéo hoặc nút trong 30 ngày kể từ khi bạn nhận hàng.',
      'Để được bảo hành, hãy liên hệ shop qua Messenger hoặc hotline, kèm mã đơn và ảnh chụp lỗi.',
    ],
    links: [{ href: '/contact', label: 'Liên hệ shop' }],
  },

  /* ── Đơn hàng và giao hàng ── */
  howToBuy: {
    keywords: 'dat hang mua hang gio hang checkout order',
    title: 'Mua hàng trực tuyến',
    body: [
      'Chọn sản phẩm và size → Thêm vào giỏ → mở giỏ hàng (BAG) → Thanh toán → điền thông tin nhận hàng → Đặt hàng.',
      'Tổng tiền hiển thị khi đặt hàng là tiền hàng (sau giảm giá), chưa gồm phí vận chuyển.',
    ],
    links: [{ href: '/shop', label: 'Bắt đầu mua sắm' }],
  },
  orderStatus: {
    keywords: 'don hang tra cuu theo doi order tracking khach vang lai khong dang nhap ma don',
    title: 'Trạng thái đơn hàng của tôi',
    body: [
      'Đơn hàng đi qua các bước: Chờ xác nhận → Đã xác nhận → Đang giao → Hoàn thành; hoặc Đã hủy.',
      'Đặt hàng không cần tài khoản: vào trang Tra cứu đơn hàng, nhập mã đơn (dạng DH2611150107 — có trong màn hình đặt hàng thành công và email xác nhận) và số điện thoại đặt hàng. Bạn cũng có thể hỏi trợ lý AI.',
      'Đã đăng nhập: xem đơn ở Tài khoản > Lịch sử đơn hàng.',
    ],
    links: [{ href: '/track-order', label: 'Tra cứu đơn hàng' }, { href: '/account/orders', label: 'Lịch sử đơn hàng' }],
  },
  shippingFee: {
    keywords: 'ship phi ship giao hang van chuyen freeship',
    title: 'Phí vận chuyển',
    body: [
      'Phí vận chuyển không tính trên website: phí tùy đơn vị vận chuyển và địa chỉ nhận, shop sẽ liên hệ báo phí cho bạn sau khi đặt hàng.',
    ],
  },
  deliveryTime: {
    keywords: 'thoi gian giao hang bao lau nhan hang ship may ngay',
    title: 'Thời gian giao hàng',
    body: [
      'Shop chuẩn bị đơn trong 1–2 ngày làm việc sau khi đơn được xác nhận.',
      'Thời gian giao: TP.HCM 1–3 ngày; các tỉnh thành khác 3–5 ngày (không tính Chủ nhật và ngày lễ). Hiện shop chỉ giao hàng trong Việt Nam.',
    ],
    links: [{ href: '/account/orders', label: 'Theo dõi đơn hàng' }],
  },

  /* ── Thanh toán và ưu đãi ── */
  payment: {
    keywords: 'thanh toan cod chuyen khoan ngan hang tien mat',
    title: 'Các phương thức thanh toán',
    body: ['Thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng.'],
  },
  coupon: {
    keywords: 'voucher ma giam gia khuyen mai code sale',
    title: 'Mã giảm giá',
    body: [
      'Nhập mã ở bước thanh toán. Mỗi mã có thể có giá trị đơn tối thiểu, hạn dùng và giới hạn lượt dùng.',
      'Mã giảm giá không cộng dồn với chiết khấu thành viên: hệ thống tự áp khoản giảm nhiều tiền hơn; mã không được áp thì không bị trừ lượt.',
    ],
    links: [{ href: '/checkout', label: 'Đến trang thanh toán' }],
  },
  invoice: {
    keywords: 'hoa don vat xuat hoa don dien tu',
    title: 'Hóa đơn',
    body: [
      'MAMAÉ Atelier xuất hóa đơn điện tử theo yêu cầu. Bạn gửi thông tin xuất hóa đơn (tên, mã số thuế, địa chỉ, email nhận hóa đơn) kèm mã đơn tới email contact@mamae.com trong vòng 7 ngày kể từ khi đặt hàng.',
    ],
  },

  /* ── Hủy, đổi trả ── */
  cancel: {
    keywords: 'huy don huy order',
    title: 'Hủy đơn hàng',
    body: [
      'Đơn chỉ hủy được khi đang ở trạng thái Chờ xác nhận hoặc Đã xác nhận.',
      'Để hủy đơn, hãy liên hệ shop qua hotline hoặc Messenger kèm mã đơn.',
    ],
    links: [{ href: '/contact', label: 'Liên hệ shop' }],
  },
  exchange: {
    keywords: 'doi hang doi size doi mau exchange',
    title: 'Làm thế nào để đổi hàng',
    body: [
      'Bạn được đổi hàng trong 7 ngày kể từ khi nhận. Sản phẩm cần còn nguyên tag, chưa giặt, chưa qua sử dụng, không có mùi lạ hay vết bẩn.',
      'Bạn có thể đổi size hoặc đổi sang mẫu khác có giá bằng hoặc cao hơn (bù phần chênh lệch). Mỗi đơn được đổi 1 lần. Không áp dụng cho sản phẩm giảm giá và phụ kiện.',
      'Phí ship khi đổi: shop chịu nếu lỗi do shop (giao sai, lỗi sản xuất); bạn chịu nếu đổi theo nhu cầu.',
      'Cách đổi: nhắn Messenger hoặc gọi hotline, kèm mã đơn và ảnh sản phẩm.',
    ],
    links: [{ href: '/contact', label: 'Liên hệ shop' }],
  },
  returns: {
    keywords: 'tra hang hoan tra loi giao sai return',
    title: 'Làm thế nào để hoàn trả hàng',
    body: [
      'Shop nhận trả hàng khi sản phẩm bị lỗi sản xuất hoặc giao sai mẫu / sai size. Bạn báo cho shop trong 3 ngày kể từ khi nhận hàng, kèm video mở hàng.',
      'Shop không nhận trả hàng khi bạn đổi ý; trường hợp này bạn có thể đổi hàng theo chính sách đổi hàng.',
    ],
    links: [{ href: '/contact', label: 'Liên hệ shop' }],
  },
  refund: {
    keywords: 'hoan tien refund tra tien',
    title: 'Hoàn tiền cho đơn hàng hoàn trả',
    body: [
      'Sau khi nhận lại và kiểm tra hàng hoàn trả, shop hoàn tiền bằng chuyển khoản trong 3–5 ngày làm việc.',
    ],
  },

  /* ── Quyền riêng tư ── */
  privacy: {
    keywords: 'du lieu bao mat quyen rieng tu',
    title: 'Chính sách quyền riêng tư',
    body: ['Cách MAMAÉ Atelier thu thập, sử dụng, lưu trữ và bảo vệ dữ liệu của bạn, cùng các quyền của bạn với dữ liệu đó.'],
    links: [{ href: '/privacy', label: 'Đọc chính sách' }],
  },
  cookies: { title: 'Cài đặt cookie', action: 'cookie' },
  ai: {
    keywords: 'chatbot tro ly ai',
    title: 'Sử dụng AI',
    body: [
      'Trợ lý mua sắm là AI trả lời tự động: tìm sản phẩm, tư vấn size, tra cứu đơn và mã giảm giá. Câu trả lời có thể chưa chính xác — với khiếu nại, đổi trả, hủy đơn, hãy gặp nhân viên.',
    ],
    links: [{ href: '/privacy#chatbot', label: 'Dữ liệu khi dùng trợ lý AI' }],
  },

  /* ── Liên hệ và cửa hàng ── */
  contact: {
    keywords: 'hotline email messenger so dien thoai lien he',
    title: 'Liên hệ với chúng tôi',
    body: ['Email: contact@mamae.com', 'Hotline: +84 387 466 222', 'Hoặc nhắn tin cho shop qua Messenger.'],
    links: [{ href: '/contact', label: 'Trang liên hệ' }],
  },
  storeAddress: {
    keywords: 'dia chi cua hang showroom o dau go vap',
    title: 'Địa chỉ cửa hàng',
    body: ['496/32/15 Dương Quảng Hàm, Phường An Nhơn, Quận Gò Vấp, TP.HCM.', 'Giờ mở cửa: 10:00–21:00 hằng ngày.'],
    map: true,
    links: [{ href: '/contact', label: 'Trang liên hệ' }],
  },
  storeHours: {
    keywords: 'gio mo cua dong cua may gio',
    title: 'Giờ mở cửa',
    body: ['Cửa hàng mở cửa 10:00–21:00 hằng ngày.'],
    links: [{ href: '/contact', label: 'Địa chỉ cửa hàng' }],
  },
};

/** Cột "Các thắc mắc thường gặp". */
export const HELP_FAQ = ['orderStatus', 'deliveryTime', 'shippingFee', 'payment', 'exchange', 'cancel', 'size', 'coupon'];

/** "Tất cả các chủ đề trợ giúp": mỗi nhóm 1 khối, xếp 3 cột trên máy tính. */
export const HELP_GROUPS = [
  { title: 'Tài khoản MAMAÉ Atelier của tôi', topics: ['signIn', 'emailCode', 'forgotPassword', 'profile', 'membership'] },
  { title: 'Sản phẩm và size', topics: ['availability', 'size', 'material', 'warranty'] },
  { title: 'Đơn hàng và giao hàng', topics: ['howToBuy', 'orderStatus', 'shippingFee', 'deliveryTime'] },
  { title: 'Thanh toán và ưu đãi', topics: ['payment', 'coupon', 'invoice'] },
  { title: 'Hủy, đổi trả và hoàn tiền', topics: ['cancel', 'exchange', 'returns', 'refund'] },
  { title: 'Quyền riêng tư', topics: ['privacy', 'cookies', 'ai'] },
  { title: 'Liên hệ và cửa hàng', topics: ['contact', 'storeAddress', 'storeHours'] },
];

/**
 * Ý chính của chính sách đổi trả in cuối hóa đơn bán hàng — rút gọn từ các chủ đề exchange / returns / invoice ở trên.
 * Sửa chính sách ở trên thì sửa luôn ở đây cho khớp.
 */
export const RECEIPT_POLICY = [
  'Đổi hàng trong 7 ngày kể từ khi nhận: còn nguyên tag, chưa giặt, chưa qua sử dụng.',
  'Mỗi đơn đổi 1 lần; không áp dụng cho sản phẩm giảm giá và phụ kiện.',
  'Trả hàng khi lỗi sản xuất hoặc giao sai mẫu / size: báo shop trong 3 ngày, kèm video mở hàng.',
  'Không nhận trả hàng khi đổi ý.',
  'Xuất hóa đơn điện tử theo yêu cầu trong 7 ngày kể từ khi mua.',
];

/** Chủ đề có mở được không (có câu trả lời hoặc có hành động). */
export const isOpenable = (t) => Boolean(t && (t.body?.length || t.action));

/* ── Bản tiếng Anh: ghép chữ của helpContent.en.js vào cấu trúc ở trên (href / action / thứ tự giữ nguyên) ── */
const TOPICS_EN = Object.fromEntries(Object.entries(HELP_TOPICS).map(([id, t]) => {
  const e = HELP_TOPICS_EN[id] || {};
  return [id, {
    ...t,
    title: e.title || t.title,
    body: e.body || t.body,
    // tìm được bằng cả từ khóa tiếng Anh lẫn tiếng Việt
    keywords: [t.keywords, e.keywords].filter(Boolean).join(' '),
    links: t.links?.map((l, i) => ({ ...l, label: e.links?.[i] || l.label })),
  }];
}));
const GROUPS_EN = HELP_GROUPS.map((g, i) => ({ ...g, title: HELP_GROUP_TITLES_EN[i] || g.title }));

/** Chủ đề / nhóm theo ngôn ngữ đang chọn. */
export const helpTopics = (lang) => (lang === 'en' ? TOPICS_EN : HELP_TOPICS);
export const helpGroups = (lang) => (lang === 'en' ? GROUPS_EN : HELP_GROUPS);
