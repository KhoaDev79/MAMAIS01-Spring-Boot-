/**
 * Bản tiếng Anh của nội dung trang Trợ giúp (content/helpContent.js). Cùng id chủ đề; chỉ chứa chữ hiển thị
 * (title, body, nhãn link, từ khóa tìm kiếm tiếng Anh). Href, action, thứ tự lấy từ bản tiếng Việt.
 * Sửa nội dung 1 bản thì sửa cả bản kia.
 */
export const HELP_TOPICS_EN = {
  /* ── Account ── */
  signIn: {
    keywords: 'login sign in sign up register account google',
    title: 'Signing up and signing in',
    body: [
      'There are 3 ways to sign in: receive a 6-digit code by email (no password needed), sign in with a password, or continue with Google.',
      'New email address: after entering your email, fill in your name in the "Complete your registration" step, then enter the code sent to your email — your account is created straight away.',
    ],
    links: ['Sign in or create an account'],
  },
  emailCode: {
    keywords: 'otp code email not received verification',
    title: 'Signing in with an email code',
    body: [
      'Enter your email → tap Continue → open the email and enter the 6-digit code. The code is valid for 10 minutes and can only be used once.',
      "Didn't receive the code? Check your Spam / Promotions folder too. You can resend the code after 60 seconds, up to 5 times per hour. After 5 wrong attempts the code is cancelled — request a new one.",
    ],
    links: ['Sign in'],
  },
  forgotPassword: {
    keywords: 'forgot password reset',
    title: 'Forgot password',
    body: [
      'On the "Sign in with password" screen, choose "Forgot your password?", enter your email to receive a 6-digit code, then enter the code and your new password — you will be signed in straight away.',
      'You can also sign in with an email code without a password.',
    ],
    links: ['Go to sign in'],
  },
  profile: {
    keywords: 'profile address change password personal details',
    title: 'Managing your profile and addresses',
    body: [
      'Once signed in, go to Account to edit your personal details, save delivery addresses for next time and change your password.',
    ],
    links: ['Account details', 'Saved addresses', 'Change password'],
  },
  membership: {
    keywords: 'membership tier vip loyalty points discount',
    title: 'Loyalty programme',
    body: [
      'Accounts are ranked by total spend: the item total (after discounts, excluding shipping) of orders that were delivered and paid.',
      'Once you reach a tier, you automatically get a % discount on the item total of every future order — no code needed. Higher tiers get bigger discounts. Cancelled or refunded orders do not count.',
    ],
    links: ['View my tier'],
  },

  /* ── Products and sizes ── */
  availability: {
    keywords: 'sold out in stock availability',
    title: 'Product availability',
    body: [
      'On the product page, choose an available size to add it to your bag. Sold-out products show SOLD OUT when you hover over them on the Shop page.',
      'The AI assistant can check which products are in stock for you.',
    ],
    links: ['Go to Shop'],
  },
  size: {
    keywords: 'size guide chart height weight fit advice',
    title: 'What is my size?',
    body: [
      'The size chart (where available) is in the DESCRIPTION section of each product page.',
      'Not sure? Send your height and weight to the AI assistant for size advice.',
    ],
  },
  material: { title: 'Materials and care' },
  warranty: { title: 'Product warranty' },

  /* ── Orders and delivery ── */
  howToBuy: {
    keywords: 'order buy bag cart checkout',
    title: 'Shopping online',
    body: [
      'Choose a product and size → Add to bag → open your bag (BAG) → Checkout → fill in your delivery details → Place order.',
      'The total shown at checkout is the item total (after discounts) and does not include shipping.',
    ],
    links: ['Start shopping'],
  },
  orderStatus: {
    keywords: 'order status track tracking lookup',
    title: 'My order status',
    body: [
      'Orders go through these steps: Pending → Confirmed → Shipping → Completed; or Cancelled.',
      'Signed in: see your orders in Account > Order history. Not signed in: send the AI assistant your order number (e.g. DH2611150107) and the phone number used for the order to look it up.',
    ],
    links: ['Order history'],
  },
  shippingFee: {
    keywords: 'shipping fee delivery cost free shipping',
    title: 'Shipping costs',
    body: [
      "Shipping is not calculated on the website: the cost depends on the carrier and your delivery address, and we'll contact you with the shipping fee after you place your order.",
    ],
  },
  deliveryTime: { title: 'Delivery times' },

  /* ── Payment and offers ── */
  payment: {
    keywords: 'payment cod cash bank transfer',
    title: 'Payment methods',
    body: ['Cash on delivery (COD) or bank transfer.'],
  },
  coupon: {
    keywords: 'voucher coupon discount code promo sale',
    title: 'Coupon codes',
    body: [
      'Enter your code at checkout. Each code may have a minimum order value, an expiry date and a usage limit.',
      "Coupon codes can't be combined with member discounts: we automatically apply whichever saves you more; a code that isn't applied is not used up.",
    ],
    links: ['Go to checkout'],
  },
  invoice: { title: 'Invoices' },

  /* ── Cancellations and returns ── */
  cancel: {
    keywords: 'cancel order cancellation',
    title: 'Cancelling an order',
    body: [
      'An order can only be cancelled while it is Pending or Confirmed.',
      'To cancel, contact us by hotline or Messenger with your order number.',
    ],
    links: ['Contact us'],
  },
  exchange: { title: 'How to exchange an item' },
  returns: { title: 'How to return an item' },
  refund: { title: 'Refunds for returned orders' },

  /* ── Privacy ── */
  privacy: {
    keywords: 'privacy data security personal',
    title: 'Privacy policy',
    body: ['How MAMAIS01 collects, uses, stores and protects your data, and your rights over it.'],
    links: ['Read the policy'],
  },
  cookies: { title: 'Cookie settings' },
  ai: {
    keywords: 'chatbot ai assistant',
    title: 'Using AI',
    body: [
      'The shopping assistant is an AI that replies automatically: it can find products, give size advice, and look up orders and coupon codes. Its answers may not always be accurate — for complaints, returns or cancellations, please talk to our staff.',
    ],
    links: ['Your data when using the AI assistant'],
  },

  /* ── Contact and stores ── */
  contact: {
    keywords: 'hotline email messenger phone contact',
    title: 'Contact us',
    body: ['Email: CONTACT@MAMAIS01.COM', 'Hotline: +84 387 466 222', 'Or message us on Messenger.'],
    links: ['Contact page'],
  },
  storeAddress: { title: 'Store address' },
  storeHours: { title: 'Opening hours' },
};

/** Tên các nhóm chủ đề, theo đúng thứ tự HELP_GROUPS. */
export const HELP_GROUP_TITLES_EN = [
  'My MAMAIS01 account',
  'Products and sizes',
  'Orders and delivery',
  'Payment and offers',
  'Cancellations, returns and refunds',
  'Privacy',
  'Contact and stores',
];
